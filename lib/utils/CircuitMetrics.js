/**
 * CircuitMetrics - Analyzes and calculates metrics for quantum circuits
 * Provides depth, width, gate counts, and execution cost estimates
 */

import { GateMapper } from '../quantum/GateMapper.js';

export class CircuitMetrics {
    constructor() {
        // Gate complexity costs (execution cost estimates)
        this.gateCosts = {
            // Single-qubit gates (1 unit each)
            'h': 1, 'x': 1, 'y': 1, 'z': 1, 's': 1, 't': 1,
            'rx': 1, 'ry': 1, 'rz': 1,
            'u1': 1, 'u2': 1, 'u3': 1,
            'sx': 1, 'sdg': 1, 'tdg': 1, 'p': 1, 'phase': 1,
            'i': 1, 'id': 1, 'identity': 1,

            // Two-qubit gates (10 units each)
            'cx': 10, 'cnot': 10, 'cy': 10, 'cz': 10,
            'ch': 10, 'cp': 10,
            'crx': 10, 'cry': 10, 'crz': 10,
            'cu': 10,

            // SWAP gates (30 units, 20 for iSWAP)
            'swap': 30, 'iswap': 20,
            'cswap': 30, 'fredkin': 30,

            // Toffoli gate (50 units)
            'ccx': 50, 'toffoli': 50, 'ccnot': 50,

            // Measurement
            'measure': 1, 'm': 1,

            // Barrier (0 cost)
            'barrier': 0
        };
    }

    /**
     * Calculate all metrics for a circuit
     * @param {QuantumCircuit} circuit - Circuit to analyze
     * @returns {Object} Complete metrics object
     */
    calculateAll(circuit) {
        if (!circuit) {
            return {
                width: 0,
                depth: 0,
                gateCount: 0,
                gateCounts: {},
                executionCost: 0,
                stateSpaceDimension: 0
            };
        }

        const flatGates = this.flattenGates(circuit.gates);
        const gateCounts = this.countGatesByType(flatGates);

        return {
            width: this.calculateWidth(circuit),
            depth: this.calculateDepth(circuit.gates),
            gateCount: flatGates.filter(gate => !this._isBarrier(gate)).length,
            gateCounts,
            executionCost: this.calculateExecutionCost(flatGates),
            stateSpaceDimension: this.calculateStateSpaceDimension(circuit)
        };
    }

    /**
     * Calculate circuit width (number of qubits)
     * @param {QuantumCircuit} circuit - Circuit to analyze
     * @returns {number} Number of qubits
     */
    calculateWidth(circuit) {
        return circuit.numQubits || 0;
    }

    /**
     * Calculate circuit depth (number of layers when every gate acts as early as possible)
     * @param {Array<Array>} gates - 2D gate array [qubit][column]
     * @returns {number} Circuit depth, barriers do not count as a layer
     */
    calculateDepth(gates) {
        return this._calculateLayers(gates, gate => !this._isBarrier(gate));
    }

    /**
     * Length of the longest path through the circuit, counting only some of the gates
     * @private
     * @param {Array<Array>} gates - 2D gate array [qubit][column]
     * @param {Function} isCounted - Decides if a gate adds to the length
     * @returns {number} Length of the longest path
     */
    _calculateLayers(gates, isCounted) {
        if (!Array.isArray(gates)) return 0;

        const rows = gates.map(row => (Array.isArray(row) ? row : []));
        const levels = rows.map(() => 0);
        const numCols = rows.reduce((columns, row) => Math.max(columns, row.length), 0);

        for (let col = 0; col < numCols; col++) {
            // A gate on several qubits waits for all of them
            const cells = new Map();
            rows.forEach((row, qubit) => {
                const gate = row[col];
                if (!gate) return;
                const key = gate.id ?? gate;
                if (!cells.has(key)) cells.set(key, { gate, qubits: [] });
                cells.get(key).qubits.push(qubit);
            });
            for (const { gate, qubits } of cells.values()) {
                const level = Math.max(...qubits.map(qubit => levels[qubit])) + (isCounted(gate) ? 1 : 0);
                qubits.forEach(qubit => { levels[qubit] = level; });
            }
        }

        return Math.max(0, ...levels);
    }

    /**
     * Flatten gates from 2D array structure to a unique list
     * Handles multi-qubit gates to avoid double counting
     * @param {Array<Array>} gates - 2D gate array [qubit][column]
     * @returns {Array} List of unique gates
     */
    flattenGates(gates) {
        if (!gates || !Array.isArray(gates)) {
            return [];
        }

        const uniqueGates = new Map();

        gates.forEach((qubitRow, qubitIndex) => {
            if (!Array.isArray(qubitRow)) return;

            qubitRow.forEach((gate, columnIndex) => {
                if (!gate) return;

                // Use gate ID if available, otherwise create unique key
                const gateId = gate.id || `${qubitIndex}-${columnIndex}-${gate.name || 'unknown'}`;

                // Only add if not already present (avoids multi-qubit gate duplication)
                if (!uniqueGates.has(gateId)) {
                    uniqueGates.set(gateId, gate);
                }
            });
        });

        return Array.from(uniqueGates.values());
    }

    /**
     * Count gates by type
     * @param {Array} gates - Flat list of gates
     * @returns {Object} Gate type counts
     */
    countGatesByType(gates) {
        const counts = {};

        gates.forEach(gate => {
            const type = (gate.name || gate.type || gate.gate || 'unknown').toLowerCase();
            counts[type] = (counts[type] || 0) + 1;
        });

        return counts;
    }

    /**
     * Calculate estimated execution cost based on gate complexity
     * @param {Array} gates - Flat list of gates
     * @returns {number} Total estimated execution cost
     */
    calculateExecutionCost(gates) {
        let totalCost = 0;

        gates.forEach(gate => {
            const type = (gate.name || gate.type || gate.gate || '').toLowerCase();
            const cost = this.gateCosts[type] !== undefined ? this.gateCosts[type] : 1;
            totalCost += cost;
        });

        return totalCost;
    }

    /**
     * Calculate state space dimension (2^n for n qubits)
     * @param {QuantumCircuit} circuit - Circuit to analyze
     * @returns {number} State space dimension
     */
    calculateStateSpaceDimension(circuit) {
        const numQubits = circuit.numQubits || 0;
        return Math.pow(2, numQubits);
    }

    /**
     * Format metrics for display
     * @param {Object} metrics - Raw metrics object
     * @returns {Object} Formatted metrics for display
     */
    formatForDisplay(metrics) {
        const formatted = {
            'Circuit Width': `${metrics.width} qubits`,
            'Circuit Depth': metrics.depth,
            'Total Gates': metrics.gateCount,
            'Est. Execution Cost': `${metrics.executionCost} units`,
            'State Space Dim': metrics.stateSpaceDimension
        };

        // Add gate type breakdown if available
        if (metrics.gateCounts && Object.keys(metrics.gateCounts).length > 0) {
            const breakdown = Object.entries(metrics.gateCounts)
                .map(([type, count]) => `${type.toUpperCase()}: ${count}`)
                .join(', ');
            formatted['Gate Types'] = breakdown;
        }

        return formatted;
    }

    /**
     * Calculate T-depth (number of T and T† gates in the critical path)
     * Useful for fault-tolerant quantum computing
     * @param {Array<Array>} gates - 2D gate array
     * @returns {number} T-depth
     */
    calculateTDepth(gates) {
        return this._calculateLayers(gates, gate => ['t', 'tdg'].includes((gate.name || '').toLowerCase()));
    }

    /**
     * Calculate two-qubit gate depth
     * @param {Array<Array>} gates - 2D gate array
     * @returns {number} Two-qubit gate depth
     */
    calculateTwoQubitDepth(gates) {
        return this._calculateLayers(gates, gate => this._isTwoQubitGate(gate));
    }

    /**
     * Check if a gate is a two-qubit gate
     * @private
     * @param {Object} gate - Gate object
     * @returns {boolean} True if two-qubit gate
     */
    _isTwoQubitGate(gate) {
        const gateName = gate.name || gate.type || '';
        return GateMapper.isValidGateName(gateName) && GateMapper.getGateArity(gateName) === 2;
    }

    /**
     * Check if a gate is a barrier (a directive that costs no time)
     * @private
     * @param {Object} gate - Gate object
     * @returns {boolean} True if barrier
     */
    _isBarrier(gate) {
        return Boolean(gate.isBarrier) || (gate.name || '').toLowerCase() === 'barrier';
    }

    /**
     * Get gate cost for a specific gate type
     * @param {string} gateName - Gate name
     * @returns {number} Gate cost
     */
    getGateCost(gateName) {
        const normalizedName = gateName.toLowerCase();
        return this.gateCosts[normalizedName] !== undefined ? this.gateCosts[normalizedName] : 1;
    }

    /**
     * Set custom gate cost
     * @param {string} gateName - Gate name
     * @param {number} cost - Cost value
     */
    setGateCost(gateName, cost) {
        this.gateCosts[gateName.toLowerCase()] = cost;
    }
}
