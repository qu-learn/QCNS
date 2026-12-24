/**
 * QCNS - Quantum Circuit and Network Simulator
 * Quantum Simulator Module
 *
 * Provides quantum state simulation capabilities for circuits
 */

import { ComplexMath } from './ComplexMath.js';
import { QuantumGates } from './QuantumGates.js';
import { ExpressionEvaluator } from '../utils/ExpressionEvaluator.js';

export class QuantumSimulator {
    /** Largest circuit that is simulated (the state has 2^n amplitudes) */
    static MAX_QUBITS = 20;

    /** Largest circuit with a unitary matrix (the matrix has 4^n elements) */
    static MAX_UNITARY_QUBITS = 10;

    /** Limit for all states kept after measurements in the middle of a circuit */
    static MAX_TOTAL_AMPLITUDES = 1 << 22;

    constructor() {
        this.complexMath = new ComplexMath();
    }

    /**
     * Simulate a quantum circuit
     *
     * Measurements at the end of the circuit do not change the returned state. After a
     * measurement in the middle (a gate follows on the same qubit) the state depends on the
     * outcome: probabilities then cover all outcomes, stateVector belongs to the outcome
     * in measurements, and midCircuitMeasurement is true.
     * @param {QuantumCircuit} circuit - The circuit to simulate
     * @param {Object} options - Simulation options
     * @param {number} options.shots - Number of sampled runs, adds counts to the results
     * @returns {Object} Simulation results
     */
    simulate(circuit, { shots } = {}) {
        const numQubits = circuit.numQubits;
        if (numQubits > QuantumSimulator.MAX_QUBITS) {
            throw new Error(`Cannot simulate ${numQubits} qubits, the limit is ${QuantumSimulator.MAX_QUBITS}`);
        }
        if (shots !== undefined && (!Number.isInteger(shots) || shots < 1)) {
            throw new Error('Number of shots must be a positive integer');
        }

        const operations = circuit.getOperations().filter(({ gate }) => gate.name !== 'barrier');
        const measurements = this.planMeasurements(operations);

        // One branch for each outcome of the measurements in the middle of the circuit
        let branches = [{ weight: 1, state: this.createState(numQubits), bits: {} }];
        for (const operation of operations) {
            const measurement = measurements.get(operation);
            if (!measurement) {
                const matrix = this.getGateMatrix(operation.gate);
                branches.forEach(({ state }) => this.applyMatrix(state, matrix, operation.wires));
            } else if (measurement.midCircuit) {
                branches = this.splitBranches(branches, measurement);
            }
        }

        const probabilities = new Array(1 << numQubits).fill(0);
        for (const branch of branches) {
            const { re, im } = branch.state;
            for (let i = 0; i < re.length; i++) {
                probabilities[i] += branch.weight * (re[i] * re[i] + im[i] * im[i]);
            }
        }

        const finalMeasurements = [...measurements.values()].filter(m => !m.midCircuit && m.isLast);
        const sample = this.createSampler(branches, finalMeasurements);
        const { branch, bits } = sample();
        const stateVector = this.toComplexArray(branch.state);

        const results = {
            stateVector: stateVector,
            probabilities: probabilities,
            measurements: bits,
            numQubits: numQubits,
            midCircuitMeasurement: [...measurements.values()].some(m => m.midCircuit)
        };
        this.defineLazy(results, 'amplitudes', () => this.formatAmplitudes(stateVector));
        this.defineLazy(results, 'unitaryMatrix', () =>
            results.midCircuitMeasurement || numQubits > QuantumSimulator.MAX_UNITARY_QUBITS
                ? null
                : this.calculateOperationsMatrix(operations, numQubits));

        if (shots !== undefined) {
            results.shots = shots;
            results.counts = this.countShots(sample, [...measurements.values()], circuit, shots);
        }

        return results;
    }

    /**
     * Find out for each measurement if gates follow on its qubit and if a later
     * measurement writes the same classical bit
     * @param {Array} operations - Operations of the circuit
     * @returns {Map} Operation -> {wire, key, bit, midCircuit, isLast}
     */
    planMeasurements(operations) {
        const measurements = new Map();
        const usedLater = new Set();
        const writtenLater = new Set();

        for (const operation of [...operations].reverse()) {
            const { gate, wires } = operation;
            if (gate.name !== 'measure') {
                wires.forEach(wire => usedLater.add(wire));
                continue;
            }
            const key = this.getMeasurementKey(gate, wires[0]);
            measurements.set(operation, {
                wire: wires[0],
                key,
                bit: gate.options?.creg ? gate.options.creg.bit : wires[0],
                midCircuit: usedLater.has(wires[0]),
                isLast: !writtenLater.has(key)
            });
            writtenLater.add(key);
        }

        return new Map([...measurements].reverse());
    }

    /**
     * Get the name of a measurement in the results
     * @param {Object} gate - Measurement gate
     * @param {number} wire - Measured qubit
     * @returns {string} For example creg[0], or qubit_0 without a classical register
     */
    getMeasurementKey(gate, wire) {
        const creg = gate.options?.creg;
        return creg ? `${creg.name}[${creg.bit}]` : `qubit_${wire}`;
    }

    /**
     * Collapse the states for each outcome of a measurement
     * @param {Array} branches - Branches before the measurement
     * @param {Object} measurement - Entry of planMeasurements
     * @returns {Array} Branches after the measurement
     */
    splitBranches(branches, { wire, key }) {
        const next = [];

        for (const { weight, state, bits } of branches) {
            const { re, im } = state;
            const chances = [0, 0];
            for (let i = 0; i < re.length; i++) {
                chances[(i >> wire) & 1] += re[i] * re[i] + im[i] * im[i];
            }

            for (const outcome of [0, 1]) {
                if (chances[outcome] < 1e-12) continue;
                if ((next.length + 1) * re.length > QuantumSimulator.MAX_TOTAL_AMPLITUDES) {
                    throw new Error('Too many measurements in the middle of the circuit');
                }
                const scale = 1 / Math.sqrt(chances[outcome]);
                const keep = (x, i) => ((i >> wire) & 1) === outcome ? x * scale : 0;
                next.push({
                    weight: weight * chances[outcome] / (chances[0] + chances[1]),
                    state: { re: re.map(keep), im: im.map(keep) },
                    bits: { ...bits, [key]: outcome }
                });
            }
        }

        return next;
    }

    /**
     * Create a function that samples one run of the circuit
     * @param {Array} branches - Final branches
     * @param {Array} finalMeasurements - Measurements at the end of the circuit
     * @returns {Function} Returns {branch, state, bits} on each call
     */
    createSampler(branches, finalMeasurements) {
        const pickBranch = this.createPicker(branches.map(branch => branch.weight));
        const pickers = new Map();

        return () => {
            const branch = branches[pickBranch()];
            if (!pickers.has(branch)) {
                const { re, im } = branch.state;
                pickers.set(branch, this.createPicker(re.map((x, i) => x * x + im[i] * im[i])));
            }
            const state = pickers.get(branch)();
            const bits = { ...branch.bits };
            for (const { wire, key } of finalMeasurements) {
                bits[key] = (state >> wire) & 1;
            }
            return { branch, state, bits };
        };
    }

    /**
     * Create a function that returns random indices with the given weights
     * @param {Array} weights - Weights, they do not need to add up to 1
     * @returns {Function} Returns an index on each call
     */
    createPicker(weights) {
        const sums = new Float64Array(weights.length);
        let total = 0;
        for (let i = 0; i < weights.length; i++) {
            total += weights[i];
            sums[i] = total;
        }

        return () => {
            // First index with a sum above the random value, so weight 0 is never picked
            const value = Math.random() * total;
            let low = 0, high = sums.length - 1;
            while (low < high) {
                const middle = (low + high) >> 1;
                if (sums[middle] > value) high = middle;
                else low = middle + 1;
            }
            return low;
        };
    }

    /**
     * Sample many runs and count the results
     * @param {Function} sample - Function made by createSampler
     * @param {Array} measurements - All measurements of the circuit
     * @param {QuantumCircuit} circuit - The circuit
     * @param {number} shots - Number of runs
     * @returns {Object} Bit string -> count. The strings hold the classical bits, or all
     *     qubits if nothing is measured, with number 0 on the right.
     */
    countShots(sample, measurements, circuit, shots) {
        const counts = {};
        const width = measurements.length === 0 ? circuit.numQubits
            : Math.max(circuit.numClbits, ...measurements.map(({ bit }) => bit + 1));

        for (let shot = 0; shot < shots; shot++) {
            const { state, bits } = sample();
            const digits = new Array(width).fill('0');
            if (measurements.length === 0) {
                for (let i = 0; i < width; i++) digits[width - 1 - i] = (state >> i) & 1;
            }
            for (const { key, bit } of measurements) {
                digits[width - 1 - bit] = bits[key];
            }
            const label = digits.join('');
            counts[label] = (counts[label] || 0) + 1;
        }

        return counts;
    }

    /**
     * Create the state |00...0⟩. Real and imaginary parts are kept in two typed
     * arrays, bit k of the index is qubit k.
     * @param {number} numQubits - Number of qubits
     * @returns {Object} State {re, im}
     */
    createState(numQubits) {
        const size = 1 << numQubits;
        const state = { re: new Float64Array(size), im: new Float64Array(size) };
        state.re[0] = 1;
        return state;
    }

    /**
     * Convert a state to an array of complex numbers
     * @param {Object} state - State {re, im}
     * @returns {Array} Array of complex numbers
     */
    toComplexArray({ re, im }) {
        return Array.from(re, (x, i) => this.complexMath.complex(x, im[i]));
    }

    /**
     * Apply a gate matrix to a state, in place
     * @param {Object} state - State {re, im}
     * @param {Array} gateMatrix - Gate matrix
     * @param {Array} qubits - Qubit indices, the first one is the highest bit of the matrix index
     */
    applyMatrix({ re, im }, gateMatrix, qubits) {
        const size = gateMatrix.length;
        const mask = qubits.reduce((bits, qubit) => bits | (1 << qubit), 0);
        const offsets = gateMatrix.map((_, index) =>
            qubits.reduce((bits, qubit, k) => bits | (((index >> (qubits.length - 1 - k)) & 1) << qubit), 0)
        );

        // Only the non-zero elements are used, rows of the identity are left out
        const rows = [], ends = [], cols = [], valuesRe = [], valuesIm = [];
        gateMatrix.forEach((row, i) => {
            if (row.every((z, j) => z.re === (i === j ? 1 : 0) && z.im === 0)) return;
            row.forEach((z, j) => {
                if (z.re === 0 && z.im === 0) return;
                cols.push(j);
                valuesRe.push(z.re);
                valuesIm.push(z.im);
            });
            rows.push(offsets[i]);
            ends.push(cols.length);
        });

        const oldRe = new Float64Array(size), oldIm = new Float64Array(size);
        for (let base = 0; base < re.length; base++) {
            if (base & mask) continue;

            for (let i = 0; i < size; i++) {
                oldRe[i] = re[base | offsets[i]];
                oldIm[i] = im[base | offsets[i]];
            }
            for (let i = 0, k = 0; i < rows.length; i++) {
                let sumRe = 0, sumIm = 0;
                for (; k < ends[i]; k++) {
                    const a = oldRe[cols[k]], b = oldIm[cols[k]];
                    sumRe += valuesRe[k] * a - valuesIm[k] * b;
                    sumIm += valuesRe[k] * b + valuesIm[k] * a;
                }
                re[base | rows[i]] = sumRe;
                im[base | rows[i]] = sumIm;
            }
        }
    }

    /**
     * Apply a gate matrix to an array of complex numbers
     * @param {Array} stateVector - Current state
     * @param {Array} gateMatrix - Gate matrix
     * @param {Array} qubits - Qubit indices, the first one is the highest bit of the matrix index
     * @returns {Array} Updated state vector
     */
    applyMatrixToVector(stateVector, gateMatrix, qubits) {
        const state = {
            re: Float64Array.from(stateVector, z => z.re),
            im: Float64Array.from(stateVector, z => z.im)
        };
        this.applyMatrix(state, gateMatrix, qubits);
        return this.toComplexArray(state);
    }

    /**
     * Add a property that is only calculated when it is read
     * @private
     */
    defineLazy(target, name, calculate) {
        const settings = { configurable: true, enumerable: true };
        Object.defineProperty(target, name, {
            ...settings,
            get() {
                const value = calculate();
                Object.defineProperty(target, name, { ...settings, writable: true, value });
                return value;
            }
        });
    }

    /**
     * Get all gates at a specific column
     * @param {QuantumCircuit} circuit - The quantum circuit
     * @param {number} column - Column index
     * @returns {Array} Array of gates at the column
     */
    getGatesAtColumn(circuit, column) {
        const gates = [];
        const processedGates = new Set();

        for (let wire = 0; wire < circuit.numQubits; wire++) {
            if (circuit.gates[wire] && circuit.gates[wire][column]) {
                const gate = circuit.gates[wire][column];
                if (!processedGates.has(gate.id)) {
                    gates.push(gate);
                    processedGates.add(gate.id);
                }
            }
        }

        return gates;
    }

    /**
     * Apply a gate to the state vector
     * @param {Array} stateVector - Current state vector
     * @param {Object} gate - Gate to apply
     * @param {QuantumCircuit} circuit - The circuit
     * @param {number} numQubits - Number of qubits
     * @returns {Array} Updated state vector
     */
    applyGate(stateVector, gate, circuit, numQubits) {
        return this.applyMatrixToVector(stateVector, this.getGateMatrix(gate), this.findGateWires(circuit, gate));
    }

    /**
     * Find which wires a gate operates on
     * @param {QuantumCircuit} circuit - The circuit
     * @param {Object} gate - The gate
     * @returns {Array} Wire indices, controls before targets
     */
    findGateWires(circuit, gate) {
        return circuit.getGateWires(gate);
    }

    /**
     * Get the matrix representation of a gate
     * @param {Object} gate - Gate object
     * @returns {Array} Gate matrix
     */
    getGateMatrix(gate) {
        const gateDef = QuantumGates.getGate(gate.name);
        if (!gateDef.matrix) {
            throw new Error(`Gate ${gate.name} has no matrix`);
        }
        return this.parseGateMatrix(gateDef.matrix, this.getGateParameters(gate));
    }

    /**
     * Get the parameter values of a gate as numbers
     * @param {Object} gate - Gate object
     * @returns {Object} Parameter values by name
     */
    getGateParameters(gate) {
        const given = gate.options?.params || {};
        const values = {};
        for (const name of QuantumGates.getGate(gate.name).params) {
            const value = given[name];
            if (value === undefined || value === null) {
                throw new Error(`Missing parameter ${name} for gate ${gate.name}`);
            }
            values[name] = typeof value === 'string' ? ExpressionEvaluator.evaluateReal(value) : value;
            if (!Number.isFinite(values[name])) {
                throw new Error(`Parameter ${name} of gate ${gate.name} is not a number`);
            }
        }
        return values;
    }

    /**
     * Parse gate matrix with parameter substitution
     * @param {Array} matrix - Raw matrix from gate definition
     * @param {Object} params - Gate parameters
     * @returns {Array} Complex matrix
     */
    parseGateMatrix(matrix, params) {
        return matrix.map(row =>
            row.map(element => {
                if (typeof element === 'string') {
                    return this.evaluateMatrixElement(element, params);
                } else if (typeof element === 'number') {
                    return this.complexMath.complex(element, 0);
                } else {
                    return element;
                }
            })
        );
    }

    /**
     * Evaluate matrix element expressions
     * @param {string} expr - Expression to evaluate
     * @param {Object} params - Parameters
     * @returns {Object} Complex number
     */
    evaluateMatrixElement(expr, params) {
        return ExpressionEvaluator.evaluate(expr, params);
    }

    /**
     * Apply single-qubit gate to state vector
     * @param {Array} stateVector - Current state
     * @param {Array} gateMatrix - Gate matrix
     * @param {number} targetQubit - Target qubit index
     * @param {number} numQubits - Total qubits
     * @returns {Array} Updated state vector
     */
    applySingleQubitGate(stateVector, gateMatrix, targetQubit, numQubits) {
        return this.applyMatrixToVector(stateVector, gateMatrix, [targetQubit]);
    }

    /**
     * Apply two-qubit gate to state vector
     * @param {Array} stateVector - Current state
     * @param {Array} gateMatrix - Gate matrix
     * @param {number} qubit1 - First qubit
     * @param {number} qubit2 - Second qubit
     * @param {number} numQubits - Total qubits
     * @returns {Array} Updated state vector
     */
    applyTwoQubitGate(stateVector, gateMatrix, qubit1, qubit2, numQubits) {
        return this.applyMatrixToVector(stateVector, gateMatrix, [qubit1, qubit2]);
    }

    /**
     * Apply three-qubit gate to state vector
     * @param {Array} stateVector - Current state
     * @param {Array} gateMatrix - Gate matrix (8x8)
     * @param {Array} qubits - Qubit indices, the first one is the highest bit of the matrix index
     * @param {number} numQubits - Total qubits
     * @returns {Array} Updated state vector
     */
    applyThreeQubitGate(stateVector, gateMatrix, qubits, numQubits) {
        return this.applyMatrixToVector(stateVector, gateMatrix, qubits);
    }

    /**
     * Calculate measurement probabilities from state vector
     * @param {Array} stateVector - State vector
     * @returns {Array} Probabilities for each basis state
     */
    calculateProbabilities(stateVector) {
        return stateVector.map(amplitude => {
            const magnitude = this.complexMath.abs(amplitude);
            return magnitude * magnitude;
        });
    }

    /**
     * Sample one result for all measurements of a circuit. All values come from the same
     * basis state, so entangled qubits give matching results.
     * @param {QuantumCircuit} circuit - The circuit
     * @param {Array} probabilities - State probabilities at the time of the measurements
     * @returns {Object} Measurement results
     */
    handleMeasurements(circuit, probabilities) {
        const state = this.createPicker(probabilities)();
        const measurements = {};

        for (const { gate, wires } of circuit.getOperations()) {
            if (gate.name === 'measure') {
                measurements[this.getMeasurementKey(gate, wires[0])] = (state >> wires[0]) & 1;
            }
        }

        return measurements;
    }

    /**
     * Calculate single qubit measurement probabilities
     * @param {Array} stateProbabilities - Full state probabilities
     * @param {number} qubitIndex - Qubit to measure
     * @param {number} numQubits - Total qubits
     * @returns {Array} [P(0), P(1)] for the qubit
     */
    calculateQubitProbabilities(stateProbabilities, qubitIndex, numQubits) {
        let prob0 = 0, prob1 = 0;

        for (let state = 0; state < stateProbabilities.length; state++) {
            const qubitValue = (state >> qubitIndex) & 1;
            if (qubitValue === 0) {
                prob0 += stateProbabilities[state];
            } else {
                prob1 += stateProbabilities[state];
            }
        }

        return [prob0, prob1];
    }

    /**
     * Format amplitudes for display
     * @param {Array} stateVector - State vector
     * @returns {Array} Formatted amplitude strings
     */
    formatAmplitudes(stateVector) {
        return stateVector.map((amplitude, index) => ({
            state: index.toString(2).padStart(Math.log2(stateVector.length), '0'),
            amplitude: this.complexMath.format(amplitude, { precision: 4 }),
            probability: Math.pow(this.complexMath.abs(amplitude), 2)
        }));
    }

    /**
     * Calculate the unitary matrix of all gates in the circuit (measurements and
     * barriers are left out)
     * @param {QuantumCircuit} circuit - The circuit to analyze
     * @returns {Array} Unitary matrix representing the circuit
     */
    calculateUnitaryMatrix(circuit) {
        if (circuit.numQubits > QuantumSimulator.MAX_UNITARY_QUBITS) {
            throw new Error(`The unitary matrix of ${circuit.numQubits} qubits is too large, ` +
                `the limit is ${QuantumSimulator.MAX_UNITARY_QUBITS}`);
        }
        const operations = circuit.getOperations().filter(({ gate }) => gate.name !== 'barrier');
        return this.calculateOperationsMatrix(operations, circuit.numQubits);
    }

    /**
     * Calculate the unitary matrix of a list of operations
     * @param {Array} operations - Operations of a circuit
     * @param {number} numQubits - Number of qubits
     * @returns {Array} Unitary matrix
     */
    calculateOperationsMatrix(operations, numQubits) {
        const size = 1 << numQubits;

        // All columns are kept in one state of 2n qubits: the row is in the lower
        // half of the index, the column in the upper half
        const state = this.createState(2 * numQubits);
        for (let i = 0; i < size; i++) {
            state.re[i * size + i] = 1;
        }

        for (const { gate, wires } of operations) {
            if (gate.name !== 'measure') {
                this.applyMatrix(state, this.getGateMatrix(gate), wires);
            }
        }

        return Array.from({ length: size }, (_, row) =>
            Array.from({ length: size }, (_, col) =>
                this.complexMath.complex(state.re[col * size + row], state.im[col * size + row])));
    }

    /**
     * Create identity matrix of given size
     * @param {number} size - Matrix size
     * @returns {Array} Identity matrix
     */
    createIdentityMatrix(size) {
        const matrix = [];
        for (let i = 0; i < size; i++) {
            matrix[i] = [];
            for (let j = 0; j < size; j++) {
                matrix[i][j] = this.complexMath.complex(i === j ? 1 : 0, 0);
            }
        }
        return matrix;
    }

    /**
     * Build full circuit-size matrix for a gate
     * @param {Object} gate - Gate object
     * @param {QuantumCircuit} circuit - Circuit
     * @param {number} numQubits - Number of qubits
     * @returns {Array} Full-size gate matrix
     */
    buildFullGateMatrix(gate, circuit, numQubits) {
        return this.buildMultiQubitFullMatrix(this.getGateMatrix(gate), this.findGateWires(circuit, gate), numQubits);
    }

    /**
     * Build full matrix for single-qubit gate
     * @param {Array} gateMatrix - Gate matrix (2x2)
     * @param {number} targetQubit - Target qubit index
     * @param {number} numQubits - Total qubits
     * @returns {Array} Full matrix
     */
    buildSingleQubitFullMatrix(gateMatrix, targetQubit, numQubits) {
        return this.buildMultiQubitFullMatrix(gateMatrix, [targetQubit], numQubits);
    }

    /**
     * Build full matrix for two-qubit gate
     * @param {Array} gateMatrix - Gate matrix (4x4)
     * @param {number} qubit1 - First qubit
     * @param {number} qubit2 - Second qubit
     * @param {number} numQubits - Total qubits
     * @returns {Array} Full matrix
     */
    buildTwoQubitFullMatrix(gateMatrix, qubit1, qubit2, numQubits) {
        return this.buildMultiQubitFullMatrix(gateMatrix, [qubit1, qubit2], numQubits);
    }

    /**
     * Build full matrix for a gate on any number of qubits
     * @param {Array} gateMatrix - Gate matrix
     * @param {Array} qubits - Qubit indices, the first one is the highest bit of the matrix index
     * @param {number} numQubits - Total qubits
     * @returns {Array} Full matrix
     */
    buildMultiQubitFullMatrix(gateMatrix, qubits, numQubits) {
        const matrixSize = 1 << numQubits;
        const mask = qubits.reduce((bits, qubit) => bits | (1 << qubit), 0);
        const gateIndex = state => qubits.reduce((index, qubit) => (index << 1) | ((state >> qubit) & 1), 0);
        const fullMatrix = [];

        for (let i = 0; i < matrixSize; i++) {
            fullMatrix[i] = [];
            for (let j = 0; j < matrixSize; j++) {
                // The qubits the gate does not touch must stay the same
                fullMatrix[i][j] = (i & ~mask) === (j & ~mask)
                    ? gateMatrix[gateIndex(i)][gateIndex(j)]
                    : this.complexMath.complex(0, 0);
            }
        }

        return fullMatrix;
    }

    /**
     * Multiply two complex matrices
     * @param {Array} matrixA - First matrix
     * @param {Array} matrixB - Second matrix
     * @returns {Array} Product matrix
     */
    multiplyMatrices(matrixA, matrixB) {
        const size = matrixA.length;
        const result = [];

        for (let i = 0; i < size; i++) {
            result[i] = [];
            for (let j = 0; j < size; j++) {
                result[i][j] = this.complexMath.complex(0, 0);

                for (let k = 0; k < size; k++) {
                    const product = this.complexMath.multiply(matrixA[i][k], matrixB[k][j]);
                    result[i][j] = this.complexMath.add(result[i][j], product);
                }
            }
        }

        return result;
    }

    /**
     * Format matrix for display
     * @param {Array} matrix - Complex matrix
     * @param {Object} options - Formatting options
     * @returns {Array} Formatted matrix
     */
    formatMatrix(matrix, options = {}) {
        const precision = options.precision || 3;
        return matrix.map(row =>
            row.map(element => this.complexMath.format(element, { precision }))
        );
    }
}