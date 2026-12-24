/**
 * QCNS - Quantum Circuit and Network Simulator
 * QuantumNetwork class for quantum network simulation
 *
 * This class enables the definition and simulation of quantum networks
 * by managing nodes and entanglements, then converting to a single QuantumCircuit.
 */

import { QuantumCircuit } from './QuantumCircuit.js';
import { QuantumRegister } from './QuantumRegister.js';
import { ClassicalRegister } from './ClassicalRegister.js';

export class QuantumNetworkNode {
    /**
     * Create a quantum network node
     * @param {number} id - Unique node identifier
     * @param {string} name - Node name
     * @param {number} qubits - Number of qubits in this node
     */
    constructor(id, name, qubits = 2) {
        this.id = id;
        this.name = name;
        this.qubits = qubits;
        this.circuit = new QuantumCircuit(qubits, qubits);
        this.position = { x: 0, y: 0 }; // For UI positioning
    }

    /**
     * Getter for numQubits (alias for qubits)
     */
    get numQubits() {
        return this.qubits;
    }

    /**
     * Apply a gate to this node's circuit
     * @param {string} gateName - Name of the gate
     * @param {...any} args - Gate arguments (qubits, parameters)
     * @returns {QuantumNetworkNode} This node for method chaining
     */
    addGate(gateName, ...args) {
        if (typeof this.circuit[gateName] === 'function') {
            this.circuit[gateName](...args);
        } else {
            throw new Error(`Unknown gate: ${gateName}`);
        }
        return this;
    }

    /**
     * Get the circuit for this node
     * @returns {QuantumCircuit} The node's quantum circuit
     */
    getCircuit() {
        return this.circuit;
    }

    /**
     * Export node to JSON
     * @returns {Object} JSON representation
     */
    toJSON() {
        return {
            id: this.id,
            name: this.name,
            qubits: this.qubits,
            position: this.position,
            circuit: this.circuit.toJSON()
        };
    }

    /**
     * Create node from JSON
     * @param {Object} json - JSON representation
     * @returns {QuantumNetworkNode} New node instance
     */
    static fromJSON(json) {
        const node = new QuantumNetworkNode(json.id, json.name, json.qubits);
        node.position = json.position || { x: 0, y: 0 };
        if (json.circuit) {
            node.circuit = QuantumCircuit.fromJSON(json.circuit);
        }
        return node;
    }
}

export class QuantumEntanglement {
    /**
     * Create an entanglement between two nodes
     * @param {number} node1Id - First node ID
     * @param {number} qubit1 - Qubit index in first node
     * @param {number} node2Id - Second node ID
     * @param {number} qubit2 - Qubit index in second node
     * @param {string} type - Entanglement type ('EPR', 'custom')
     */
    constructor(node1Id, qubit1, node2Id, qubit2, type = 'EPR') {
        this.node1Id = node1Id;
        this.qubit1 = qubit1;
        this.node2Id = node2Id;
        this.qubit2 = qubit2;
        this.type = type;
        this.id = `${node1Id}-${qubit1}_${node2Id}-${qubit2}`;
    }

    /**
     * Export entanglement to JSON
     * @returns {Object} JSON representation
     */
    toJSON() {
        return {
            node1Id: this.node1Id,
            qubit1: this.qubit1,
            node2Id: this.node2Id,
            qubit2: this.qubit2,
            type: this.type,
            id: this.id
        };
    }

    /**
     * Create entanglement from JSON
     * @param {Object} json - JSON representation
     * @returns {QuantumEntanglement} New entanglement instance
     */
    static fromJSON(json) {
        return new QuantumEntanglement(
            json.node1Id, json.qubit1, json.node2Id, json.qubit2, json.type
        );
    }
}

export class QuantumNetwork {
    /**
     * Create a quantum network
     * @param {string} name - Network name
     */
    constructor(name = 'Quantum Network') {
        this.name = name;
        this.nodes = new Map(); // nodeId -> QuantumNetworkNode
        this.entanglements = new Map(); // entanglementId -> QuantumEntanglement
        this.nextNodeId = 0;
    }

    /**
     * Add a node to the network
     * @param {string} name - Node name
     * @param {number} qubits - Number of qubits
     * @param {Object} position - Position for UI {x, y}
     * @returns {QuantumNetworkNode} The created node
     */
    addNode(name, qubits = 2, position = { x: 0, y: 0 }) {
        const nodeId = this.nextNodeId++;
        const node = new QuantumNetworkNode(nodeId, name || `Node ${nodeId}`, qubits);
        node.position = position;
        this.nodes.set(nodeId, node);
        return node;
    }

    /**
     * Remove a node from the network
     * @param {number} nodeId - Node ID to remove
     */
    removeNode(nodeId) {
        if (!this.nodes.has(nodeId)) {
            throw new Error(`Node ${nodeId} not found`);
        }

        // Remove all entanglements involving this node
        const entanglementsToRemove = [];
        for (const [id, entanglement] of this.entanglements) {
            if (entanglement.node1Id === nodeId || entanglement.node2Id === nodeId) {
                entanglementsToRemove.push(id);
            }
        }

        entanglementsToRemove.forEach(id => this.entanglements.delete(id));
        this.nodes.delete(nodeId);
    }

    /**
     * Get a node by ID
     * @param {number} nodeId - Node ID
     * @returns {QuantumNetworkNode} The node
     */
    getNode(nodeId) {
        const node = this.nodes.get(nodeId);
        if (!node) {
            throw new Error(`Node ${nodeId} not found`);
        }
        return node;
    }

    /**
     * Get all nodes
     * @returns {Array} Array of nodes
     */
    getNodes() {
        return Array.from(this.nodes.values());
    }

    /**
     * Add an entanglement between two nodes
     * @param {number} node1Id - First node ID
     * @param {number} qubit1 - Qubit in first node
     * @param {number} node2Id - Second node ID
     * @param {number} qubit2 - Qubit in second node
     * @param {string} type - Entanglement type
     * @returns {QuantumEntanglement} The created entanglement
     */
    addEntanglement(node1Id, qubit1, node2Id, qubit2, type = 'EPR') {
        // Validate nodes exist
        if (!this.nodes.has(node1Id) || !this.nodes.has(node2Id)) {
            throw new Error('Both nodes must exist to create entanglement');
        }

        // Validate qubit indices
        const node1 = this.nodes.get(node1Id);
        const node2 = this.nodes.get(node2Id);

        const inRange = (qubit, node) => Number.isInteger(qubit) && qubit >= 0 && qubit < node.qubits;
        if (!inRange(qubit1, node1) || !inRange(qubit2, node2)) {
            throw new Error('Qubit index out of range');
        }
        if (node1Id === node2Id && qubit1 === qubit2) {
            throw new Error('A qubit cannot be entangled with itself');
        }

        // Check if qubits are already entangled
        for (const entanglement of this.entanglements.values()) {
            if ((entanglement.node1Id === node1Id && entanglement.qubit1 === qubit1) ||
                (entanglement.node2Id === node1Id && entanglement.qubit2 === qubit1) ||
                (entanglement.node1Id === node2Id && entanglement.qubit1 === qubit2) ||
                (entanglement.node2Id === node2Id && entanglement.qubit2 === qubit2)) {
                throw new Error('One or both qubits are already entangled');
            }
        }

        const entanglement = new QuantumEntanglement(node1Id, qubit1, node2Id, qubit2, type);
        this.entanglements.set(entanglement.id, entanglement);
        return entanglement;
    }

    /**
     * Add an entanglement between two nodes (alias for addEntanglement)
     * @param {number} node1Id - First node ID
     * @param {number} qubit1 - Qubit in first node
     * @param {number} node2Id - Second node ID
     * @param {number} qubit2 - Qubit in second node
     * @param {string} type - Entanglement type
     * @returns {QuantumEntanglement} The created entanglement
     */
    entangle(node1Id, qubit1, node2Id, qubit2, type = 'EPR') {
        return this.addEntanglement(node1Id, qubit1, node2Id, qubit2, type);
    }

    /**
     * Remove an entanglement
     * @param {string} entanglementId - Entanglement ID
     */
    removeEntanglement(entanglementId) {
        if (!this.entanglements.has(entanglementId)) {
            throw new Error(`Entanglement ${entanglementId} not found`);
        }
        this.entanglements.delete(entanglementId);
    }

    /**
     * Get all entanglements
     * @returns {Array} Array of entanglements
     */
    getEntanglements() {
        return Array.from(this.entanglements.values());
    }

    /**
     * Convert the network to a single quantum circuit
     * This implements the core network-to-circuit conversion logic
     * @returns {QuantumCircuit} Combined circuit representing the network
     */
    toCircuit() {
        if (this.nodes.size === 0) {
            throw new Error('Network must have at least one node');
        }

        // Assign global qubit and classical bit indices to each node
        let totalQubits = 0;
        let totalBits = 0;
        const nodeOffsets = new Map(); // nodeId -> global qubit offset
        const bitOffsets = new Map(); // nodeId -> global classical bit offset

        for (const node of this.nodes.values()) {
            if (node.circuit.numQubits > node.qubits) {
                throw new Error(`The circuit of node "${node.name}" has ${node.circuit.numQubits} qubits, ` +
                    `the node only ${node.qubits}`);
            }
            nodeOffsets.set(node.id, totalQubits);
            bitOffsets.set(node.id, totalBits);
            totalQubits += node.qubits;
            totalBits += Math.max(node.qubits, node.circuit.numClbits);
        }

        // Create the global circuit
        const globalCircuit = new QuantumCircuit(totalQubits, totalBits);

        // Step 1: Create entangled pairs (Bell states)
        for (const entanglement of this.entanglements.values()) {
            const offset1 = nodeOffsets.get(entanglement.node1Id);
            const offset2 = nodeOffsets.get(entanglement.node2Id);
            const globalQubit1 = offset1 + entanglement.qubit1;
            const globalQubit2 = offset2 + entanglement.qubit2;

            // Create EPR pair: H|0⟩ → CNOT → |Φ+⟩ = (|00⟩ + |11⟩)/√2
            globalCircuit.h(globalQubit1);
            globalCircuit.cx(globalQubit1, globalQubit2);
        }

        // Step 2: Apply individual node circuits after the entanglement setup
        const stepOffset = globalCircuit.numCols();
        for (const node of this.nodes.values()) {
            // Get the node's circuit gates and translate them to global indices
            this.translateNodeCircuitToGlobal(
                node.circuit, globalCircuit, nodeOffsets.get(node.id), stepOffset, bitOffsets.get(node.id)
            );
        }

        // Step 3: Optional final measurements could be added here
        // For now, we'll leave the circuit in superposition

        return globalCircuit;
    }

    /**
     * Translate a node's circuit to global qubit indices
     * @param {QuantumCircuit} nodeCircuit - Node's local circuit
     * @param {QuantumCircuit} globalCircuit - Global circuit to modify
     * @param {number} offset - Global qubit offset for this node
     * @param {number} stepOffset - Step offset in global circuit
     * @param {number} bitOffset - Global classical bit offset for this node
     */
    translateNodeCircuitToGlobal(nodeCircuit, globalCircuit, offset, stepOffset, bitOffset = offset) {
        for (const { gate, column, wires } of nodeCircuit.getOperations()) {
            let options = gate.options;
            if (gate.name === 'measure') {
                const bit = gate.options?.creg ? gate.options.creg.bit : wires[0];
                options = { ...options, creg: { name: globalCircuit.creg.name, bit: bit + bitOffset } };
            }

            // Translate gate to global circuit
            this.addGateToGlobalCircuit(
                globalCircuit, gate.name, wires.map(wire => wire + offset),
                column + stepOffset, options
            );
        }
    }

    /**
     * Find which wires a gate operates on (helper method)
     * @param {QuantumCircuit} circuit - The circuit
     * @param {Object} gate - The gate object
     * @returns {Array} Array of wire indices
     */
    findGateWires(circuit, gate) {
        return circuit.getGateWires(gate);
    }

    /**
     * Add a gate to the global circuit
     * @param {QuantumCircuit} globalCircuit - Target circuit
     * @param {string} gateName - Gate name
     * @param {Array} globalWires - Global wire indices
     * @param {number} column - Column position
     * @param {Object} options - Gate options
     */
    addGateToGlobalCircuit(globalCircuit, gateName, globalWires, column, options = {}) {
        globalCircuit.addGate(gateName, column, globalWires, { ...options });
    }

    /**
     * Get network statistics
     * @returns {Object} Network statistics
     */
    getNetworkStats() {
        let totalQubits = 0;
        let totalGates = 0;

        for (const node of this.nodes.values()) {
            totalQubits += node.qubits;
            totalGates += node.circuit.getOperations().filter(({ gate }) => gate.name !== 'barrier').length;
        }

        return {
            nodes: this.nodes.size,
            entanglements: this.entanglements.size,
            totalQubits,
            totalGates,
            name: this.name
        };
    }

    /**
     * Export network to JSON
     * @returns {Object} JSON representation
     */
    toJSON() {
        const nodesArray = Array.from(this.nodes.values()).map(node => node.toJSON());
        const entanglementsArray = Array.from(this.entanglements.values()).map(ent => ent.toJSON());

        return {
            name: this.name,
            nodes: nodesArray,
            entanglements: entanglementsArray,
            nextNodeId: this.nextNodeId,
            metadata: {
                created: new Date().toISOString(),
                version: '1.0',
                ...this.getNetworkStats()
            }
        };
    }

    /**
     * Create network from JSON
     * @param {Object} json - JSON representation
     * @returns {QuantumNetwork} New network instance
     */
    static fromJSON(json) {
        const network = new QuantumNetwork(json.name);

        // Import nodes
        for (const nodeData of json.nodes || []) {
            const node = QuantumNetworkNode.fromJSON(nodeData);
            network.nodes.set(node.id, node);
        }
        network.nextNodeId = Math.max(json.nextNodeId || 0, ...Array.from(network.nodes.keys(), id => id + 1));

        // Import entanglements
        for (const entData of json.entanglements || []) {
            const entanglement = QuantumEntanglement.fromJSON(entData);
            network.entanglements.set(entanglement.id, entanglement);
        }

        return network;
    }

    /**
     * Clear the entire network
     */
    clear() {
        this.nodes.clear();
        this.entanglements.clear();
        this.nextNodeId = 0;
    }
}