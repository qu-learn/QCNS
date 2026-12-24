/**
 * QCNS - Quantum Circuit and Network Simulator
 * Core QuantumCircuit class with Qiskit-like API
 *
 * This class provides a clean, modern JavaScript interface for quantum circuit construction
 * and simulation, inspired by IBM's Qiskit framework.
 */

import { ComplexMath } from './ComplexMath.js';
import { QuantumGates } from './QuantumGates.js';
import { GateMapper } from './GateMapper.js';
import { QuantumRegister } from './QuantumRegister.js';
import { ClassicalRegister } from './ClassicalRegister.js';
import { QasmTranspiler } from '../transpiler/QasmTranspiler.js';
import { QuantumSimulator } from './QuantumSimulator.js';

export class QuantumCircuit {
    /**
     * Create a new quantum circuit
     * @param {number|QuantumRegister} qubits - Number of qubits or QuantumRegister
     * @param {number|ClassicalRegister} clbits - Number of classical bits or ClassicalRegister
     */
    constructor(qubits = 1, clbits = 0) {
        // Handle different constructor signatures
        if (typeof qubits === 'number') {
            this.qreg = new QuantumRegister(qubits, 'qreg');
        } else if (qubits instanceof QuantumRegister) {
            this.qreg = qubits;
        } else {
            throw new Error('First argument must be a number or QuantumRegister');
        }

        if (typeof clbits === 'number') {
            this.creg = clbits > 0 ? new ClassicalRegister(clbits, 'creg') : null;
        } else if (clbits instanceof ClassicalRegister) {
            this.creg = clbits;
        } else if (clbits !== 0) {
            throw new Error('Second argument must be a number or ClassicalRegister');
        }

        this.numQubits = this.qreg.size;
        this.numClbits = this.creg ? this.creg.size : 0;

        // Initialize internal circuit representation
        this.gates = [];
        for (let i = 0; i < this.numQubits; i++) {
            this.gates.push([]);
        }

        // Circuit metadata
        this.name = '';
        this.params = {};
        this.customGates = {};

        // Import gate definitions and utilities from the original quantum-circuit.js
        this.basicGates = QuantumGates.getBasicGates();
        this.complexMath = new ComplexMath();

        // Initialize quantum state (after complexMath is available)
        this.state = {};
        this.stateBits = 0;
        this.initState();
    }

    /**
     * Getter for numClassicalBits (alias for numClbits)
     */
    get numClassicalBits() {
        return this.numClbits;
    }

    /**
     * Initialize quantum state to |00...0⟩
     */
    initState() {
        this.resetState();
        this.state["0"] = this.complexMath.complex(1, 0);
    }

    /**
     * Reset quantum state
     */
    resetState() {
        this.state = {};
        this.stateBits = 0;
    }

    // ============================================================================
    // QISKIT-LIKE API METHODS
    // ============================================================================

    /**
     * Apply Hadamard gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    h(qubit) {
        this.addGate('h', -1, qubit);
        return this;
    }

    /**
     * Apply Pauli-X gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    x(qubit) {
        this.addGate('x', -1, qubit);
        return this;
    }

    /**
     * Apply Pauli-Y gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    y(qubit) {
        this.addGate('y', -1, qubit);
        return this;
    }

    /**
     * Apply Pauli-Z gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    z(qubit) {
        this.addGate('z', -1, qubit);
        return this;
    }

    /**
     * Apply S gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    s(qubit) {
        this.addGate('s', -1, qubit);
        return this;
    }

    /**
     * Apply T gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    t(qubit) {
        this.addGate('t', -1, qubit);
        return this;
    }

    /**
     * Apply CNOT (CX) gate
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    cx(control, target) {
        this.addGate('cx', -1, [control, target]);
        return this;
    }

    /**
     * Apply CNOT gate (alias for cx)
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    cnot(control, target) {
        return this.cx(control, target);
    }

    /**
     * Apply CZ gate
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    cz(control, target) {
        this.addGate('cz', -1, [control, target]);
        return this;
    }

    /**
     * Apply SWAP gate
     * @param {number} qubit1 - First qubit index
     * @param {number} qubit2 - Second qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    swap(qubit1, qubit2) {
        this.addGate('swap', -1, [qubit1, qubit2]);
        return this;
    }

    /**
     * Apply Toffoli (CCX) gate
     * @param {number} control1 - First control qubit index
     * @param {number} control2 - Second control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    ccx(control1, control2, target) {
        this.addGate('ccx', -1, [control1, control2, target]);
        return this;
    }

    /**
     * Apply Toffoli gate (alias for ccx)
     * @param {number} control1 - First control qubit index
     * @param {number} control2 - Second control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    toffoli(control1, control2, target) {
        return this.ccx(control1, control2, target);
    }

    /**
     * Apply Toffoli gate (alias for ccx)
     * @param {number} control1 - First control qubit index
     * @param {number} control2 - Second control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    ccnot(control1, control2, target) {
        return this.ccx(control1, control2, target);
    }

    /**
     * Apply Fredkin (CSWAP) gate
     * @param {number} control - Control qubit index
     * @param {number} target1 - First target qubit index
     * @param {number} target2 - Second target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    cswap(control, target1, target2) {
        this.addGate('cswap', -1, [control, target1, target2]);
        return this;
    }

    /**
     * Apply Fredkin gate (alias for cswap)
     * @param {number} control - Control qubit index
     * @param {number} target1 - First target qubit index
     * @param {number} target2 - Second target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    fredkin(control, target1, target2) {
        return this.cswap(control, target1, target2);
    }

    /**
     * Apply rotation around X axis
     * @param {number} theta - Rotation angle in radians
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    rx(theta, qubit) {
        this.addGate('rx', -1, qubit, { params: { theta } });
        return this;
    }

    /**
     * Apply rotation around Y axis
     * @param {number} theta - Rotation angle in radians
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    ry(theta, qubit) {
        this.addGate('ry', -1, qubit, { params: { theta } });
        return this;
    }

    /**
     * Apply rotation around Z axis
     * @param {number} theta - Rotation angle in radians
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    rz(theta, qubit) {
        this.addGate('rz', -1, qubit, { params: { theta } });
        return this;
    }

    /**
     * Apply S-dagger gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    sdg(qubit) {
        this.addGate('sdg', -1, qubit);
        return this;
    }

    /**
     * Apply T-dagger gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    tdg(qubit) {
        this.addGate('tdg', -1, qubit);
        return this;
    }

    /**
     * Apply sqrt(X) gate to qubit
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    sx(qubit) {
        this.addGate('sx', -1, qubit);
        return this;
    }

    /**
     * Apply phase gate to qubit
     * @param {number} lambda - Phase angle in radians
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    p(lambda, qubit) {
        this.addGate('p', -1, qubit, { params: { lambda } });
        return this;
    }

    /**
     * Apply phase gate (alias for p)
     * @param {number} lambda - Phase angle in radians
     * @param {number} qubit - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    phase(lambda, qubit) {
        this.addGate('phase', -1, qubit, { params: { lambda } });
        return this;
    }

    /**
     * Apply controlled-phase gate
     * @param {number} lambda - Phase angle in radians
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    cp(lambda, control, target) {
        this.addGate('cp', -1, [control, target], { params: { lambda } });
        return this;
    }

    /**
     * Apply controlled-H gate
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    ch(control, target) {
        this.addGate('ch', -1, [control, target]);
        return this;
    }

    /**
     * Apply controlled-Y gate
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    cy(control, target) {
        this.addGate('cy', -1, [control, target]);
        return this;
    }

    /**
     * Apply controlled-RX gate
     * @param {number} theta - Rotation angle in radians
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    crx(theta, control, target) {
        this.addGate('crx', -1, [control, target], { params: { theta } });
        return this;
    }

    /**
     * Apply controlled-RY gate
     * @param {number} theta - Rotation angle in radians
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    cry(theta, control, target) {
        this.addGate('cry', -1, [control, target], { params: { theta } });
        return this;
    }

    /**
     * Apply controlled-RZ gate
     * @param {number} theta - Rotation angle in radians
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    crz(theta, control, target) {
        this.addGate('crz', -1, [control, target], { params: { theta } });
        return this;
    }

    /**
     * Apply controlled-U gate with relative phase
     * @param {number} theta - Theta parameter
     * @param {number} phi - Phi parameter
     * @param {number} lambda - Lambda parameter
     * @param {number} gamma - Gamma parameter (relative phase)
     * @param {number} control - Control qubit index
     * @param {number} target - Target qubit index
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    cu(theta, phi, lambda, gamma, control, target) {
        this.addGate('cu', -1, [control, target], {
            params: { theta, phi, lambda, gamma }
        });
        return this;
    }

    /**
     * Apply measurement to qubit
     * @param {number} qubit - Qubit to measure
     * @param {number} cbit - Classical bit to store result
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    measure(qubit, cbit) {
        if (!this.creg || !Number.isInteger(cbit) || cbit < 0 || cbit >= this.numClbits) {
            throw new Error('Classical register not available or classical bit index out of range');
        }
        this.addGate('measure', -1, qubit, { creg: { name: this.creg.name, bit: cbit } });
        return this;
    }

    /**
     * Measure all qubits to classical register
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    measure_all() {
        if (!this.creg || this.numClbits < this.numQubits) {
            throw new Error('Classical register must have at least as many bits as qubits');
        }
        for (let i = 0; i < this.numQubits; i++) {
            this.measure(i, i);
        }
        return this;
    }

    /**
     * Add a barrier across specified qubits (or all qubits if none specified)
     * Barriers are used to prevent gate optimization across them and for visual separation
     * @param {Array<number>} qubits - Optional array of qubit indices (defaults to all qubits)
     * @returns {QuantumCircuit} This circuit for method chaining
     */
    barrier(qubits = null) {
        const targetQubits = qubits || Array.from({ length: this.numQubits }, (_, i) => i);
        this.addGate('barrier', -1, targetQubits);
        return this;
    }

    // ============================================================================
    // CIRCUIT MANIPULATION METHODS (adapted from original quantum-circuit.js)
    // ============================================================================

    /**
     * Add gate to circuit
     * @param {string} gateName - Gate name
     * @param {number} column - Column position (-1 for append)
     * @param {number|Array} wires - Wire index or array of wire indices
     * @param {Object} options - Gate options (parameters, etc.)
     */
    addGate(gateName, column, wires, options) {
        const name = GateMapper.normalizeGateName(gateName);
        const wireList = Array.isArray(wires) ? wires : [wires];
        this.validateGateWires(name, wireList);

        // Find column position
        let targetColumn = column;
        if (column < 0) {
            targetColumn = this.lastNonEmptyPlace(wireList) + 1;
            if (name === 'measure' && options?.creg) {
                // Results for the same classical bit are written in the given order
                targetColumn = Math.max(targetColumn, this.lastMeasurementInto(options.creg) + 1);
            }
        } else if (!Number.isInteger(column)) {
            throw new Error(`Invalid column: ${column}`);
        }

        // Ensure gates array is large enough for ALL wires
        for (let wire = 0; wire < this.numQubits; wire++) {
            while (this.gates[wire].length <= targetColumn) {
                this.gates[wire].push(null);
            }
        }

        // A gate that was in the way is replaced, on all of its wires
        for (const wire of wireList) {
            const replaced = this.gates[wire][targetColumn];
            if (!replaced) continue;
            for (const row of this.gates) {
                if (QuantumCircuit.isSameGate(row[targetColumn], replaced)) {
                    row[targetColumn] = null;
                }
            }
        }

        // Generate unique gate ID
        const gateId = this.randomString();

        // Create gate object. The rows of the grid do not say which wire is the
        // control and which is the target, so the given order is kept on the gate.
        const gate = {
            name: name,
            id: gateId,
            wires: [...wireList],
            options: options || {}
        };

        // Place gate on all specified wires
        for (let wire of wireList) {
            this.gates[wire][targetColumn] = gate;
        }

        // Reset state since circuit has changed
        this.resetState();
    }

    /**
     * Check that a gate can act on the given wires
     * @param {string} gateName - Gate name
     * @param {Array<number>} wires - Wire indices
     * @throws {Error} If a wire does not exist, is used twice, or the number of wires is wrong
     */
    validateGateWires(gateName, wires) {
        for (const wire of wires) {
            if (!Number.isInteger(wire) || wire < 0 || wire >= this.numQubits) {
                throw new Error(`Qubit index ${wire} out of range (the circuit has ${this.numQubits} qubits)`);
            }
        }
        if (new Set(wires).size !== wires.length) {
            throw new Error(`Gate ${gateName} uses the same qubit twice: ${wires.join(', ')}`);
        }
        const arity = GateMapper.getGateArity(gateName);
        if (gateName === 'barrier' ? wires.length === 0 : wires.length !== arity) {
            throw new Error(`Gate ${gateName} needs ${arity} qubit${arity > 1 ? 's' : ''}, got ${wires.length}`);
        }
    }

    /**
     * Get number of columns in circuit
     */
    numCols() {
        return this.gates.reduce((columns, row) => Math.max(columns, row.length), 0);
    }

    /**
     * Get all gates in the order they act, column by column
     * @returns {Array<Object>} List of {gate, column, wires}
     */
    getOperations() {
        const operations = [];
        for (let column = 0; column < this.numCols(); column++) {
            const cells = new Map();
            this.gates.forEach((row, wire) => {
                const gate = row[column];
                if (!gate) return;
                const key = gate.id ?? gate;
                if (!cells.has(key)) cells.set(key, { gate, column, wires: [] });
                cells.get(key).wires.push(wire);
            });
            for (const operation of cells.values()) {
                operation.wires = QuantumCircuit.orderWires(operation.gate, operation.wires);
                operations.push(operation);
            }
        }
        return operations;
    }

    /**
     * Get the wires a gate acts on, in the order they were given to addGate
     * (for example control before target)
     * @param {Object} gate - Gate object of this circuit
     * @returns {Array<number>} Wire indices
     */
    getGateWires(gate) {
        const occupied = [];
        for (let wire = 0; wire < this.gates.length; wire++) {
            if (this.gates[wire].some(other => QuantumCircuit.isSameGate(other, gate))) {
                occupied.push(wire);
            }
        }
        return QuantumCircuit.orderWires(gate, occupied);
    }

    /**
     * Check if two grid cells hold the same gate (copies made by JSON share the id)
     */
    static isSameGate(a, b) {
        return Boolean(a && b) && (a === b || (a.id !== undefined && a.id === b.id));
    }

    /**
     * Put occupied wires into the order stored on the gate. Circuits saved by older
     * versions have no stored order, for those the wires are in ascending order.
     */
    static orderWires(gate, occupied) {
        const { wires } = gate;
        const matches = Array.isArray(wires) && wires.length === occupied.length &&
            occupied.every(wire => wires.includes(wire));
        return matches ? [...wires] : occupied;
    }

    /**
     * Find last non-empty position for given wires
     * @param {Array} wires - Array of wire indices
     * @returns {number} Column index, -1 if the wires are empty
     */
    lastNonEmptyPlace(wires) {
        let col = this.numCols() - 1;
        while (col >= 0 && !wires.some(wire => this.gates[wire][col])) {
            col--;
        }
        return col;
    }

    /**
     * Find the last column with a measurement into a classical bit
     * @param {Object} creg - Classical bit {name, bit}
     * @returns {number} Column index, -1 if there is none
     */
    lastMeasurementInto(creg) {
        let last = -1;
        for (const row of this.gates) {
            row.forEach((gate, col) => {
                const target = gate && gate.name === 'measure' && gate.options?.creg;
                if (target && target.name === creg.name && target.bit === creg.bit) {
                    last = Math.max(last, col);
                }
            });
        }
        return last;
    }

    /**
     * Generate random string for gate ID
     */
    randomString(len = 17) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < len; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    // ============================================================================
    // SIMULATION METHODS
    // ============================================================================

    /**
     * Run the circuit simulation
     * @param {number} shots - Optional number of sampled runs, adds counts to the results
     * @returns {Object} Simulation results
     */
    run(shots) {
        const simulator = new QuantumSimulator();
        const results = simulator.simulate(this, { shots });

        // Add QASM code to results
        results.qasm = this.qasm();

        // The circuit is there for the visualizer, but is left out when results are printed
        Object.defineProperty(results, 'circuit', { value: this, configurable: true, writable: true });

        // Keep the non-zero amplitudes for getState and getProbabilities
        this.resetState();
        this.stateBits = this.numQubits;
        results.stateVector.forEach((amplitude, index) => {
            if (amplitude.re !== 0 || amplitude.im !== 0) this.state[index] = amplitude;
        });

        return results;
    }

    /**
     * Simulate the circuit (alias for run)
     * @param {number} shots - Optional number of sampled runs, adds counts to the results
     * @returns {Object} Simulation results
     */
    simulate(shots) {
        return this.run(shots);
    }

    /**
     * Get quantum state of the last run
     * @returns {Object} Non-zero amplitudes by basis state index, empty if gates were added after the run
     */
    getState() {
        return { ...this.state };
    }

    /**
     * Get measurement probabilities
     * @returns {Object} Probabilities of the last run by basis state index
     */
    getProbabilities() {
        const probabilities = {};
        for (const state in this.state) {
            const amplitude = this.state[state];
            probabilities[state] = Math.pow(amplitude.re, 2) + Math.pow(amplitude.im, 2);
        }
        return probabilities;
    }

    // ============================================================================
    // EXPORT METHODS
    // ============================================================================

    /**
     * Export circuit to OpenQASM v3
     * @param {Object} options - Transpilation options
     * @returns {string} OpenQASM v3 representation
     */
    qasm(options = {}) {
        return this.toQASMv3(options);
    }

    /**
     * Export circuit to OpenQASM v3 (detailed method)
     * @param {Object} options - Transpilation options
     * @param {boolean} options.includeVersion - Include version declaration (default: true)
     * @param {boolean} options.includeStdGates - Include stdgates.inc (default: true)
     * @param {boolean} options.includeComments - Include generated comments (default: true)
     * @param {boolean} options.optimize - Apply optimizations (default: false)
     * @returns {string} OpenQASM v3 code
     */
    toQASMv3(options = {}) {
        const transpiler = new QasmTranspiler();

        // Validate circuit before transpilation
        transpiler.validate(this);

        // Transpile to OpenQASM v3
        return transpiler.transpile(this, options);
    }

    /**
     * Export circuit as JSON
     * @returns {Object} JSON representation
     */
    toJSON() {
        return {
            numQubits: this.numQubits,
            numClbits: this.numClbits,
            gates: this.gates,
            name: this.name,
            qreg: this.qreg.toJSON(),
            creg: this.creg ? this.creg.toJSON() : null
        };
    }

    /**
     * Create circuit from JSON
     * @param {Object} json - JSON representation
     * @returns {QuantumCircuit} New circuit instance
     */
    static fromJSON(json) {
        if (!json || !Array.isArray(json.gates)) {
            throw new Error('Invalid circuit JSON: the gates are missing');
        }
        const qreg = json.qreg ? QuantumRegister.fromJSON(json.qreg) : (json.numQubits || json.gates.length);
        const creg = json.creg ? ClassicalRegister.fromJSON(json.creg) : (json.numClbits || 0);

        const circuit = new QuantumCircuit(qreg, creg);
        if (json.gates.length !== circuit.numQubits) {
            throw new Error(`Invalid circuit JSON: ${json.gates.length} rows of gates for ${circuit.numQubits} qubits`);
        }

        // A gate on several wires is written once per wire, make it one object again
        const gatesById = new Map();
        const readGate = gate => ({
            ...gate,
            name: GateMapper.normalizeGateName(gate.name),
            options: gate.options || {}
        });
        circuit.gates = json.gates.map(row => row.map(gate => {
            if (!gate) return null;
            if (gate.id === undefined) return readGate(gate);
            if (!gatesById.has(gate.id)) gatesById.set(gate.id, readGate(gate));
            return gatesById.get(gate.id);
        }));
        circuit.name = json.name || '';

        return circuit;
    }
}