/**
 * QCNS - Quantum Circuit and Network Simulator
 * OpenQASM Parser Module
 *
 * This module reads OpenQASM 2 and 3 programs into QuantumCircuit objects. Supported are
 * register declarations, the gates of the QCNS gate table, gate definitions, barriers and
 * measurements. Everything else (reset, if, loops, gate modifiers, ...) is reported as an error.
 */

import { QuantumCircuit } from '../quantum/QuantumCircuit.js';
import { QuantumRegister } from '../quantum/QuantumRegister.js';
import { ClassicalRegister } from '../quantum/ClassicalRegister.js';
import { QuantumGates } from '../quantum/QuantumGates.js';
import { ExpressionEvaluator } from '../utils/ExpressionEvaluator.js';

/** iSWAP is not part of stdgates.inc, so exported programs bring this definition along */
export const ISWAP_DEFINITION = 'gate iswap a, b { s a; s b; h a; cx a, b; cx b, a; h b; }';

// Other names of gates in the QCNS gate table (equal up to a global phase)
const GATE_ALIASES = {
    U: 'u3',
    u: 'u3',
    CX: 'cx',
    cnot: 'cx',
    phase: 'p',
    cphase: 'cp',
    cu1: 'cp',
    cu3: 'cu'
};

const MAX_QUBITS = 1000;

export class QasmParser {
    /**
     * Read an OpenQASM program
     * @param {string} code - OpenQASM 2 or 3 code
     * @returns {QuantumCircuit} The circuit
     * @throws {Error} If the program is not valid or uses an unsupported feature
     */
    parse(code) {
        if (typeof code !== 'string' || code.trim() === '') {
            throw new Error('QASM code must be a non-empty string');
        }

        this.line = 1;
        this.registers = new Map();     // name -> {type, name, size, offset}
        this.definitions = new Map();   // name -> {params, qubits, body}
        this.operations = [];           // {name, wires, params} or {name: 'measure', wires, bit}

        for (const statement of this.splitStatements(code)) {
            this.line = statement.line;
            if (statement.body !== undefined) {
                this.readDefinition(statement);
            } else {
                this.readStatement(statement.text);
            }
        }

        return this.buildCircuit();
    }

    /** @private */
    fail(message) {
        throw new Error(`QASM line ${this.line}: ${message}`);
    }

    /**
     * Split a program at semicolons and find gate definitions
     * @private
     * @param {string} code - Program or body of a gate definition
     * @returns {Array} List of {text, line} or {text, line, body} for a definition
     */
    splitStatements(code) {
        // Comments become spaces, line breaks are kept for the line numbers
        const text = code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, comment => comment.replace(/[^\n]/g, ' '));
        const statements = [];
        let start = 0;
        let line = this.line;

        const cut = end => {
            const raw = text.slice(start, end);
            const blank = raw.length - raw.trimStart().length;
            const statement = {
                text: raw.trim().replace(/\s+/g, ' '),
                line: line + raw.slice(0, blank).split('\n').length - 1
            };
            line += raw.split('\n').length - 1;
            start = end + 1;
            return statement;
        };

        for (let i = 0; i < text.length; i++) {
            if (text[i] === ';') {
                const statement = cut(i);
                if (statement.text) statements.push(statement);
            } else if (text[i] === '{') {
                const statement = cut(i);
                this.line = statement.line;
                const end = text.indexOf('}', i);
                if (!/^gate\b/.test(statement.text)) this.failUnsupported(statement.text);
                if (end < 0) this.fail('a closing "}" is missing');
                statement.body = text.slice(start, end);
                statement.bodyLine = line;
                cut(end);
                statements.push(statement);
                i = end;
            } else if (text[i] === '}') {
                this.line = cut(i).line;
                this.fail('unexpected "}"');
            }
        }

        const rest = cut(text.length);
        if (rest.text) {
            this.line = rest.line;
            this.fail(`";" is missing after "${rest.text}"`);
        }
        return statements;
    }

    /** @private */
    failUnsupported(text) {
        const word = text.match(/^[A-Za-z_]\w*/);
        this.fail(word ? `"${word[0]}" is not supported` : `cannot read "${text}"`);
    }

    /**
     * Read a statement outside of gate definitions
     * @private
     */
    readStatement(text) {
        let match;

        if ((match = text.match(/^OPENQASM (\d+)(?:\.\d+)?$/))) {
            if (match[1] !== '2' && match[1] !== '3') this.fail(`OpenQASM version ${match[1]} is not supported`);
        } else if (/^include ?["'][^"']*["']$/.test(text)) {
            // The gates of stdgates.inc and qelib1.inc are built in
        } else if ((match = text.match(/^(qubit|bit) ?(?:\[ ?(\d+) ?\])? ?([^\W\d]\w*)(?: ?= ?measure (.+))?$/u))) {
            this.declare(match[1], match[3], match[2]);
            if (match[4]) {
                if (match[1] === 'qubit') this.fail('a qubit cannot store a measurement');
                this.measure(match[4], match[3]);
            }
        } else if ((match = text.match(/^(qreg|creg) ([^\W\d]\w*) ?(?:\[ ?(\d+) ?\])?$/u))) {
            this.declare(match[1] === 'qreg' ? 'qubit' : 'bit', match[2], match[3]);
        } else if ((match = text.match(/^measure (.+?) ?-> ?(.+)$/))) {
            this.measure(match[1], match[2]);
        } else if ((match = text.match(/^([^=]+?) ?= ?measure (.+)$/))) {
            this.measure(match[2], match[1]);
        } else if ((match = text.match(/^measure (.+)$/))) {
            this.measure(match[1], null);
        } else {
            this.readGate(text);
        }
    }

    /** @private */
    declare(type, name, size = '1') {
        if (this.registers.has(name)) this.fail(`"${name}" is declared twice`);
        if (Number(size) < 1) this.fail(`register "${name}" is empty`);
        const offset = this.countBits(type);
        if (offset + Number(size) > MAX_QUBITS) this.fail(`too many ${type}s (max ${MAX_QUBITS})`);
        this.registers.set(name, { type, name, size: Number(size), offset });
    }

    /** @private */
    countBits(type) {
        return [...this.registers.values()].reduce((sum, r) => sum + (r.type === type ? r.size : 0), 0);
    }

    /**
     * Get the global indices of an operand like q or q[2]
     * @private
     */
    resolve(operand, type) {
        const match = operand.trim().match(/^([^\W\d]\w*)(?: ?\[ ?(\d+) ?\])?$/u);
        if (!match) this.fail(`cannot read the operand "${operand.trim()}"`);

        const register = this.registers.get(match[1]);
        if (!register || register.type !== type) this.fail(`"${match[1]}" is not a declared ${type} register`);
        if (match[2] === undefined) {
            return Array.from({ length: register.size }, (_, i) => register.offset + i);
        }
        if (Number(match[2]) >= register.size) {
            this.fail(`index ${match[2]} of "${register.name}" is out of range`);
        }
        return [register.offset + Number(match[2])];
    }

    /** @private */
    measure(source, target) {
        const qubits = this.resolve(source, 'qubit');
        const bits = target === null ? null : this.resolve(target, 'bit');
        if (bits && bits.length !== qubits.length) {
            this.fail(`cannot measure ${qubits.length} qubits into ${bits.length} bits`);
        }
        qubits.forEach((wire, i) => {
            this.operations.push({ name: 'measure', wires: [wire], bit: bits ? bits[i] : null });
        });
    }

    /**
     * Read a gate or barrier and add it to the operations
     * @private
     */
    readGate(text) {
        const call = this.readCall(text);
        if (!call) return;

        if (call.name === 'barrier') {
            const operands = call.operands.length > 0 ? call.operands
                : [...this.registers.values()].filter(r => r.type === 'qubit').map(r => r.name);
            const wires = operands.flatMap(operand => this.resolve(operand, 'qubit'));
            if (wires.length > 0) this.operations.push({ name: 'barrier', wires: [...new Set(wires)] });
            return;
        }

        // A register as operand applies the gate to each of its qubits
        const operands = call.operands.map(operand => this.resolve(operand, 'qubit'));
        const size = Math.max(...operands.map(wires => wires.length));
        if (operands.some(wires => wires.length !== 1 && wires.length !== size)) {
            this.fail('the registers have different sizes');
        }
        const params = this.evaluate(call.params, {});
        for (let i = 0; i < size; i++) {
            this.apply(call, params, operands.map(wires => wires.length === 1 ? wires[0] : wires[i]));
        }
    }

    /**
     * Read the name, parameters and operands of a gate and look up the gate
     * @private
     * @returns {Object|null} {name, params, operands, definition}, null for a global phase
     */
    readCall(text) {
        const match = text.match(/^([A-Za-z_]\w*) ?(.*)$/);
        if (!match) this.fail(`cannot read "${text}"`);

        const name = match[1];
        let rest = match[2];
        let params = [];
        if (rest.startsWith('(')) {
            const parts = this.splitBrackets(rest);
            params = parts.inside;
            rest = parts.after;
        }
        const operands = rest.trim() === '' ? [] : rest.split(',').map(operand => operand.trim());

        if (name === 'gphase' && operands.length === 0) return null; // Cannot be observed
        if (name === 'barrier') return { name, params, operands };

        const definition = this.definitions.get(name);
        const known = Object.hasOwn(GATE_ALIASES, name) ? GATE_ALIASES[name] : name;
        const gate = QuantumGates.hasGate(known) ? QuantumGates.getGate(known) : null;
        if (!definition && !gate?.matrix) {
            const isStatement = operands.length === 0 || /[@={}\[\]]|->/.test(operands[0].replace(/\[ ?\d+ ?\]$/, '')) ||
                /^(reset|if|else|for|while|def|let|const|input|output|delay|opaque|box|return|end|ctrl|negctrl|inv|pow)$/.test(name);
            if (isStatement) this.failUnsupported(text);
            this.fail(`unknown gate "${name}"`);
        }

        const paramCount = definition ? definition.params.length : name === 'cu3' ? 3 : gate.params.length;
        const qubitCount = definition ? definition.qubits.length : Math.log2(gate.matrix.length);
        if (params.length !== paramCount) {
            this.fail(`gate "${name}" needs ${paramCount} parameters, got ${params.length}`);
        }
        if (operands.length !== qubitCount) {
            this.fail(`gate "${name}" needs ${qubitCount} qubits, got ${operands.length}`);
        }
        if (name === 'cu3' && !definition) params = [...params, '0'];
        return { name: known, params, operands, definition };
    }

    /**
     * Split "(a, f(b)) rest" into its parameters and the rest
     * @private
     */
    splitBrackets(text) {
        const inside = [];
        let depth = 0;
        let start = 1;
        for (let i = 0; i < text.length; i++) {
            if (text[i] === '(') depth++;
            if (text[i] === ')') depth--;
            if ((text[i] === ',' && depth === 1) || depth === 0) {
                inside.push(text.slice(start, i).trim());
                start = i + 1;
            }
            if (depth === 0) {
                return { inside: inside.length === 1 && inside[0] === '' ? [] : inside, after: text.slice(i + 1) };
            }
        }
        return this.fail('a closing bracket is missing');
    }

    /** @private */
    evaluate(params, variables) {
        return params.map(param => {
            try {
                return ExpressionEvaluator.evaluateReal(param, variables);
            } catch (error) {
                return this.fail(error.message);
            }
        });
    }

    /**
     * Add a gate to the operations, gate definitions are replaced by their content
     * @private
     */
    apply({ name, definition }, params, wires) {
        if (new Set(wires).size !== wires.length) this.fail(`gate "${name}" uses the same qubit twice`);
        if (!definition) {
            const names = QuantumGates.getGate(name).params;
            const values = Object.fromEntries(names.map((param, i) => [param, params[i]]));
            this.operations.push({ name, wires, params: names.length > 0 ? values : undefined });
            return;
        }

        const variables = Object.fromEntries(definition.params.map((param, i) => [param, params[i]]));
        const wireOf = Object.fromEntries(definition.qubits.map((qubit, i) => [qubit, wires[i]]));
        for (const call of definition.body) {
            const inner = call.operands.map(operand => wireOf[operand]);
            if (call.name === 'barrier') {
                this.operations.push({ name: 'barrier', wires: inner.length > 0 ? inner : wires });
            } else {
                this.apply(call, this.evaluate(call.params, variables), inner);
            }
        }
    }

    /**
     * Read a gate definition
     * @private
     */
    readDefinition({ text, line, body, bodyLine }) {
        const withoutSpaces = code => code.replace(/\s/g, '');
        if (withoutSpaces(`${text}{${body}}`) === withoutSpaces(ISWAP_DEFINITION)) return;

        const match = text.match(/^gate ([^\W\d]\w*) ?(\([^)]*\))? ?(.*)$/u);
        const list = names => names.split(',').map(name => name.trim()).filter(name => name !== '');
        if (!match || list(match[3]).length === 0) this.fail(`cannot read "${text}"`);
        const params = list((match[2] || '()').slice(1, -1));
        const qubits = list(match[3]);

        this.line = bodyLine;
        const calls = [];
        for (const statement of this.splitStatements(body)) {
            this.line = statement.line;
            const call = this.readCall(statement.text);
            if (!call) continue;
            const stranger = call.operands.find(operand => !qubits.includes(operand));
            if (stranger !== undefined) this.fail(`"${stranger}" is not a qubit of gate "${match[1]}"`);
            calls.push(call);
        }
        this.line = line;
        this.definitions.set(match[1], { params, qubits, body: calls });
    }

    /** @private */
    buildCircuit() {
        const registersOf = type => [...this.registers.values()].filter(register => register.type === type);
        const qregs = registersOf('qubit');
        const cregs = registersOf('bit');
        if (qregs.length === 0) throw new Error('QASM code declares no qubits');

        // A circuit has one register of each kind, several registers are joined
        const qreg = new QuantumRegister(this.countBits('qubit'), qregs.length === 1 ? qregs[0].name : 'qreg');
        const creg = cregs.length === 0 ? 0
            : new ClassicalRegister(this.countBits('bit'), cregs.length === 1 ? cregs[0].name : 'creg');

        const circuit = new QuantumCircuit(qreg, creg);
        for (const { name, wires, params, bit } of this.operations) {
            if (name === 'measure' && bit !== null) {
                circuit.measure(wires[0], bit);
            } else {
                circuit.addGate(name, -1, wires, params ? { params } : {});
            }
        }
        return circuit;
    }
}
