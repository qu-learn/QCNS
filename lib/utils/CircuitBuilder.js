/**
 * CircuitBuilder - Converts gate grid representation to QuantumCircuit instances
 * Handles the conversion logic between UI state and circuit state
 */

import { QuantumCircuit } from '../quantum/QuantumCircuit.js';
import { GateMapper } from '../quantum/GateMapper.js';

export class CircuitBuilder {
    /**
     * Build a QuantumCircuit from a 2D gate grid
     * @param {Array<Array>} gateGrid - 2D array of gate objects [qubit][column]
     * @param {number} numQubits - Number of qubits
     * @param {number} numDepth - Circuit depth (number of columns)
     * @returns {QuantumCircuit} Constructed circuit
     */
    buildCircuitFromGrid(gateGrid, numQubits, numDepth) {
        const bits = gateGrid.flat().filter(gate => gate && gate.bit !== undefined).map(gate => gate.bit + 1);
        const circuit = new QuantumCircuit(numQubits, Math.max(numQubits, ...bits));

        // Process column by column to maintain gate order
        for (let col = 0; col < numDepth; col++) {
            const processedQubits = new Set();

            for (let q = 0; q < numQubits; q++) {
                // Skip if qubit already processed in this column (multi-qubit gates)
                if (processedQubits.has(q)) continue;

                const gate = gateGrid[q][col];
                if (!gate) continue;

                // Barrier - one gate for all qubits that have it in this column
                if (gate.isBarrier) {
                    const barrierQubits = [];
                    for (let other = q; other < numQubits; other++) {
                        if (gateGrid[other][col]?.isBarrier) barrierQubits.push(other);
                    }
                    circuit.addGate('barrier', col, barrierQubits);
                    barrierQubits.forEach(other => processedQubits.add(other));
                    continue;
                }

                // Add gate to circuit based on type
                this._addGateToCircuit(circuit, gate, q, col, processedQubits);
            }
        }

        return circuit;
    }

    /**
     * Add a gate from the grid to the circuit
     * @private
     * @param {QuantumCircuit} circuit - Circuit instance
     * @param {Object} gate - Gate object from grid
     * @param {number} qubit - Current qubit index
     * @param {number} column - Current column index
     * @param {Set} processedQubits - Set of already processed qubits
     */
    _addGateToCircuit(circuit, gate, qubit, column, processedQubits) {
        // The other qubits of a multi-qubit gate are added together with its first control
        if (gate.control === false || gate.source !== undefined || gate.sources !== undefined) {
            return;
        }

        const name = GateMapper.normalizeGateName(gate.name);
        const wires = [qubit];
        if (GateMapper.getGateArity(name) === 3) wires.push(gate.control2);
        if (GateMapper.getGateArity(name) >= 2) wires.push(gate.target);
        if (wires.includes(undefined)) {
            throw new Error(`Gate ${gate.name} at qubit ${qubit}, column ${column} has no target`);
        }

        const options = {};
        if (name === 'measure') {
            options.creg = { name: circuit.creg.name, bit: gate.bit ?? qubit };
        }
        const paramNames = GateMapper.getGateParameters(name);
        if (gate.params !== undefined) {
            options.params = { ...gate.params };
        } else if (paramNames.length > 0 && gate.param !== undefined) {
            options.params = { [paramNames[0]]: gate.param };
        }

        circuit.addGate(name, column, wires, options);
        wires.forEach(wire => processedQubits.add(wire));
    }

    /**
     * Convert a circuit to a gate grid (the reverse of buildCircuitFromGrid)
     * @param {QuantumCircuit} circuit - Circuit to convert
     * @returns {Object} Object with gateGrid, numQubits, and numDepth
     */
    buildGridFromCircuit(circuit) {
        const numQubits = circuit.numQubits;
        const numDepth = circuit.numCols();
        const gateGrid = this.createEmptyGrid(numQubits, numDepth);
        const gridNames = { id: 'I', sdg: 'Sdg', tdg: 'Tdg', measure: 'M', barrier: 'Barrier' };

        for (const { gate, column, wires } of circuit.getOperations()) {
            const cell = { name: gridNames[gate.name] || gate.name.toUpperCase() };
            const paramNames = GateMapper.getGateParameters(gate.name);
            if (paramNames.length > 0) {
                cell.param = gate.options?.params?.[paramNames[0]];
                cell.params = { ...gate.options?.params };
            }

            if (gate.name === 'barrier') {
                wires.forEach(wire => { gateGrid[wire][column] = { ...cell, isBarrier: true }; });
            } else if (wires.length === 3) {
                const [control, control2, target] = wires;
                gateGrid[control][column] = { ...cell, control: true, control2, target };
                gateGrid[control2][column] = { ...cell, control: true, source: control, target };
                gateGrid[target][column] = { ...cell, control: false, sources: [control, control2] };
            } else if (wires.length === 2) {
                const [control, target] = wires;
                gateGrid[control][column] = { ...cell, control: true, target };
                gateGrid[target][column] = { ...cell, control: false, source: control };
            } else {
                if (gate.name === 'measure' && gate.options?.creg) {
                    cell.bit = gate.options.creg.bit;
                }
                gateGrid[wires[0]][column] = cell;
            }
        }

        return { gateGrid, numQubits, numDepth };
    }

    /**
     * Validate gate grid structure
     * @param {Array<Array>} gateGrid - Gate grid to validate
     * @param {number} expectedQubits - Expected number of qubits
     * @param {number} expectedDepth - Expected depth
     * @returns {Object} {valid: boolean, errors: Array<string>}
     */
    validateGateGrid(gateGrid, expectedQubits, expectedDepth) {
        const errors = [];

        // Check grid dimensions
        if (!Array.isArray(gateGrid)) {
            errors.push('Gate grid is not an array');
            return { valid: false, errors };
        }

        if (gateGrid.length !== expectedQubits) {
            errors.push(`Gate grid has ${gateGrid.length} qubits, expected ${expectedQubits}`);
        }

        // Check each qubit row
        for (let q = 0; q < gateGrid.length; q++) {
            if (!Array.isArray(gateGrid[q])) {
                errors.push(`Qubit ${q} is not an array`);
                continue;
            }

            if (gateGrid[q].length !== expectedDepth) {
                errors.push(`Qubit ${q} has depth ${gateGrid[q].length}, expected ${expectedDepth}`);
            }

            // Check for invalid gate references
            for (let col = 0; col < gateGrid[q].length; col++) {
                const gate = gateGrid[q][col];
                if (gate === null || gate === undefined) continue;

                if (!GateMapper.isValidGateName(gate.name)) {
                    errors.push(`Gate at [${q}][${col}] has unknown name: ${gate.name}`);
                    continue;
                }

                // A multi-qubit gate needs another qubit, or a link to its first control
                const isPartner = gate.control === false || gate.source !== undefined || gate.sources !== undefined;
                if (GateMapper.getGateArity(gate.name) > 1 && !isPartner &&
                    (gate.target === undefined || gate.target === q)) {
                    errors.push(`Gate at [${q}][${col}] needs a target on another qubit`);
                }

                // Validate multi-qubit gate references
                if (gate.target !== undefined && !this._isValidQubit(gate.target, expectedQubits)) {
                    errors.push(`Gate at [${q}][${col}] has invalid target: ${gate.target}`);
                }

                if (gate.control2 !== undefined && !this._isValidQubit(gate.control2, expectedQubits)) {
                    errors.push(`Gate at [${q}][${col}] has invalid control2: ${gate.control2}`);
                }

                if (gate.source !== undefined && !this._isValidQubit(gate.source, expectedQubits)) {
                    errors.push(`Gate at [${q}][${col}] has invalid source: ${gate.source}`);
                }
            }
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }

    /**
     * Check if qubit index is valid
     * @private
     * @param {number} qubit - Qubit index
     * @param {number} totalQubits - Total number of qubits
     * @returns {boolean} Whether qubit is valid
     */
    _isValidQubit(qubit, totalQubits) {
        return Number.isInteger(qubit) && qubit >= 0 && qubit < totalQubits;
    }

    /**
     * Calculate circuit depth from gate grid (ignoring empty columns)
     * @param {Array<Array>} gateGrid - Gate grid
     * @returns {number} Effective circuit depth
     */
    calculateEffectiveDepth(gateGrid) {
        let maxDepth = 0;

        for (const qubitRow of gateGrid) {
            for (let col = qubitRow.length - 1; col >= 0; col--) {
                if (qubitRow[col] !== null && qubitRow[col] !== undefined) {
                    maxDepth = Math.max(maxDepth, col + 1);
                    break;
                }
            }
        }

        return maxDepth;
    }

    /**
     * Create an empty gate grid
     * @param {number} numQubits - Number of qubits
     * @param {number} numDepth - Circuit depth
     * @returns {Array<Array>} Empty gate grid
     */
    createEmptyGrid(numQubits, numDepth) {
        return Array.from({ length: numQubits }, () =>
            Array.from({ length: numDepth }, () => null)
        );
    }
}
