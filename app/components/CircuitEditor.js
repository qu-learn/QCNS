/**
 * Circuit Component - Reusable Quantum Circuit Editor
 * This component can be instantiated multiple times for different circuits
 */

import { GatePlacementManager } from '../utils/GatePlacementManager.js';
import { CircuitBuilder } from '../../lib/utils/CircuitBuilder.js';
import { CircuitSerializer } from '../../lib/utils/CircuitSerializer.js';
import { QuantumCircuit } from '../../lib/quantum/QuantumCircuit.js';
import { QuantumGates } from '../../lib/quantum/QuantumGates.js';
import { GateMapper } from '../../lib/quantum/GateMapper.js';
import { FileExporter } from '../utils/FileExporter.js';
import { FileImporter } from '../utils/FileImporter.js';
import { showNotification } from '../utils/Notifications.js';

const MAX_QUBITS = 10;
const MAX_DEPTH = 20;

class CircuitComponent {
    constructor(containerId, options = {}) {
        this.containerId = containerId;
        this.container = document.getElementById(containerId);

        // Options with defaults
        this.options = {
            qubits: options.qubits || 3,
            depth: options.depth || 8,
            showControls: options.showControls !== false,
            showResults: options.showResults !== false,
            circuit: options.circuit || null,
            onCircuitChange: options.onCircuitChange || null
        };

        // Circuit instance
        this.circuit = this.options.circuit || new QuantumCircuit(this.options.qubits, this.options.qubits);

        // State management
        this.gateGrid = []; // 2D array: gateGrid[qubit][column]
        this.selectedGate = null;

        // Initialize utility modules
        this.gatePlacementManager = new GatePlacementManager();
        this.circuitBuilder = new CircuitBuilder();
        this.circuitSerializer = new CircuitSerializer();
        this.fileExporter = new FileExporter();
        this.fileImporter = new FileImporter();

        // Initialize component
        this.initialize();
    }

    initialize() {
        if (this.options.circuit) {
            this.setCircuit(this.options.circuit);
        } else {
            this.initializeGrid();
            this.rebuild();
        }
    }

    /**
     * Draw the whole component again, the gates in the grid are kept
     */
    rebuild() {
        if (this.visualizer) {
            this.visualizer.destroy();
            this.visualizer = null;
        }

        this.render();
        this.attachEventListeners();
        this.loadCircuitFromGrid();

        // Initialize quantum visualizer AFTER render
        if (this.options.showResults) {
            this.visualizer = new QuantumVisualizer(`${this.containerId}-visualizer`, {
                chartColor: 'rgba(59, 130, 246, 0.6)',
                chartBorderColor: 'rgba(59, 130, 246, 1)',
                showToggle: true
            });
        }
    }

    render() {
        const html = `
            ${this.options.showControls ? this.renderControls() : ''}
            <div class="circuit-component">
                ${this.renderGatePalette()}
                ${this.renderCircuitCanvas()}
            </div>
            ${this.options.showResults ? '<div id="' + this.containerId + '-visualizer"></div>' : ''}
        `;
        this.container.innerHTML = html;
    }

    renderControls() {
        return `
            <div class="circuit-controls">
                <div class="control-group">
                    <label for="${this.containerId}-qubits">Qubits:</label>
                    <input type="number" id="${this.containerId}-qubits" class="qubit-count-input" value="${this.options.qubits}" min="1" max="${MAX_QUBITS}">
                </div>
                <div class="control-group">
                    <label for="${this.containerId}-depth">Depth:</label>
                    <input type="number" id="${this.containerId}-depth" class="depth-input" value="${this.options.depth}" min="1" max="${MAX_DEPTH}">
                </div>
                <button class="btn btn-success run-btn">Run Simulation</button>
                <button class="btn btn-warning clear-btn">Clear</button>
                <button class="btn btn-secondary export-btn">Export QASM</button>
                <button class="btn btn-secondary export-json-btn">Export JSON</button>
                <button class="btn btn-primary import-btn">Import (QASM/JSON)</button>
            </div>
        `;
    }

    renderGatePalette() {
        const gates = {
            'Basic Gates': [
                { name: 'H', label: 'Hadamard', class: 'hadamard' },
                { name: 'X', label: 'Pauli-X', class: 'pauli' },
                { name: 'Y', label: 'Pauli-Y', class: 'pauli' },
                { name: 'Z', label: 'Pauli-Z', class: 'pauli' },
                { name: 'I', label: 'Identity', class: 'pauli' }
            ],
            'Phase Gates': [
                { name: 'S', label: 'S Gate', class: 'phase' },
                { name: 'Sdg', label: 'S†', class: 'phase' },
                { name: 'T', label: 'T Gate', class: 'phase' },
                { name: 'Tdg', label: 'T†', class: 'phase' },
                { name: 'SX', label: '√X', class: 'phase' }
            ],
            'Rotation Gates': [
                { name: 'RX', label: 'RX(θ)', class: 'rotation' },
                { name: 'RY', label: 'RY(θ)', class: 'rotation' },
                { name: 'RZ', label: 'RZ(θ)', class: 'rotation' }
            ],
            'Multi-Qubit Gates': [
                { name: 'CX', label: 'CNOT', class: 'control' },
                { name: 'CY', label: 'CY', class: 'control' },
                { name: 'CZ', label: 'CZ', class: 'control' },
                { name: 'SWAP', label: 'SWAP', class: 'control' },
                { name: 'CCX', label: 'Toffoli', class: 'control' }
            ],
            'Measurement': [
                { name: 'M', label: 'Measure', class: 'pauli' }
            ],
            'Directives': [
                { name: 'B', label: 'Barrier', class: 'barrier' }
            ]
        };

        let paletteHtml = '<div class="gate-palette"><h3>Gate Palette</h3>';

        for (const [category, gateList] of Object.entries(gates)) {
            paletteHtml += `
                <div class="gate-category">
                    <h4>${category}</h4>
                    <div class="gate-grid">
            `;

            gateList.forEach(gate => {
                paletteHtml += `
                    <div class="gate-item">
                        <div class="gate-button ${gate.class}" draggable="true" data-gate="${gate.name}"
                             role="button" tabindex="0" aria-pressed="false" aria-label="${gate.label} gate">
                            ${gate.name}
                        </div>
                        <div class="gate-label">${gate.label}</div>
                    </div>
                `;
            });

            paletteHtml += `
                    </div>
                </div>
            `;
        }

        paletteHtml += '</div>';
        return paletteHtml;
    }

    renderCircuitCanvas() {
        let canvasHtml = '<div class="circuit-area"><div class="circuit-canvas">';

        for (let q = 0; q < this.options.qubits; q++) {
            canvasHtml += `
                <div class="qubit-line" data-qubit="${q}">
                    <div class="qubit-label">q${q}</div>
                    <div class="qubit-wire" data-qubit="${q}">
            `;

            for (let col = 0; col < this.options.depth; col++) {
                canvasHtml += `
                    <div class="gate-slot" data-qubit="${q}" data-column="${col}" role="button" tabindex="0"></div>
                `;
            }

            canvasHtml += `
                    </div>
                </div>
            `;
        }

        canvasHtml += '</div></div>';
        return canvasHtml;
    }


    initializeGrid() {
        this.gateGrid = Array(this.options.qubits).fill(null).map(() => Array(this.options.depth).fill(null));
    }

    attachEventListeners() {
        const container = this.container;

        // Gate palette drag events
        const gateButtons = container.querySelectorAll('.gate-button');
        gateButtons.forEach(btn => {
            btn.addEventListener('dragstart', (e) => this.handleGateDragStart(e));
            btn.addEventListener('click', (e) => this.handleGateClick(e));
            btn.addEventListener('keydown', (e) => this.handleActivationKey(e, () => this.handleGateClick(e)));
        });

        // Gate slot events
        const gateSlots = container.querySelectorAll('.gate-slot');
        gateSlots.forEach(slot => {
            slot.addEventListener('dragover', (e) => this.handleDragOver(e));
            slot.addEventListener('drop', (e) => this.handleDrop(e));
            slot.addEventListener('dragleave', (e) => this.handleDragLeave(e));
            slot.addEventListener('click', (e) => this.handleSlotClick(e));
            slot.addEventListener('dblclick', (e) => this.handleSlotDoubleClick(e));
            slot.addEventListener('keydown', (e) => this.handleSlotKey(e));
        });

        // The connections are placed by the position of the slots, which is only known
        // while the circuit is visible
        if (this.resizeObserver) this.resizeObserver.disconnect();
        this.resizeObserver = new ResizeObserver(() => this.redrawConnections());
        this.resizeObserver.observe(container.querySelector('.circuit-canvas'));

        // Control buttons
        if (this.options.showControls) {
            const runBtn = container.querySelector('.run-btn');
            const clearBtn = container.querySelector('.clear-btn');
            const exportBtn = container.querySelector('.export-btn');
            const exportJsonBtn = container.querySelector('.export-json-btn');
            const importBtn = container.querySelector('.import-btn');
            const qubitInput = container.querySelector('.qubit-count-input');
            const depthInput = container.querySelector('.depth-input');

            if (runBtn) runBtn.addEventListener('click', () => this.runSimulation());
            if (clearBtn) clearBtn.addEventListener('click', () => this.clearCircuit());
            if (exportBtn) exportBtn.addEventListener('click', () => this.exportQASM());
            if (exportJsonBtn) exportJsonBtn.addEventListener('click', () => this.exportCircuitJSON());
            if (importBtn) importBtn.addEventListener('click', () => this.importQASM());
            if (qubitInput) qubitInput.addEventListener('change', (e) => this.updateQubits(Number(e.target.value)));
            if (depthInput) depthInput.addEventListener('change', (e) => this.updateDepth(Number(e.target.value)));
        }

    }

    handleGateDragStart(e) {
        const gateName = e.target.dataset.gate;
        e.dataTransfer.setData('gate', gateName);
        e.dataTransfer.effectAllowed = 'copy';
        e.target.style.opacity = '0.5';
        setTimeout(() => e.target.style.opacity = '1', 0);
    }

    handleGateClick(e) {
        const button = e.currentTarget;
        const gateName = button.dataset.gate;
        const isSelected = this.selectedGate !== gateName;
        this.selectedGate = isSelected ? gateName : null;

        // Visual feedback
        this.container.querySelectorAll('.gate-button').forEach(btn => {
            btn.classList.toggle('selected', isSelected && btn === button);
            btn.setAttribute('aria-pressed', String(isSelected && btn === button));
        });

        if (isSelected) {
            this.showNotification(`Selected ${gateName} gate. Click on circuit slots to place.`, 'info');
        }
    }

    handleActivationKey(e, action) {
        if ((e.key === 'Enter' || e.key === ' ') && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            action();
        }
    }

    handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        e.target.classList.add('drag-over');
    }

    handleDragLeave(e) {
        e.target.classList.remove('drag-over');
    }

    handleDrop(e) {
        e.preventDefault();
        e.target.classList.remove('drag-over');

        const gateName = e.dataTransfer.getData('gate');
        if (!gateName) return; // Something else was dropped

        this.placeGate(gateName, ...this.getSlotPosition(e.currentTarget));
    }

    getSlotPosition(slot) {
        return [parseInt(slot.dataset.qubit), parseInt(slot.dataset.column)];
    }

    handleSlotClick(e) {
        const [qubit, column] = this.getSlotPosition(e.currentTarget);
        if (this.selectedGate && !this.gateGrid[qubit][column]) {
            this.placeGate(this.selectedGate, qubit, column);
            this.lastPlacement = { qubit, column, time: Date.now() };
        }
    }

    handleSlotDoubleClick(e) {
        const [qubit, column] = this.getSlotPosition(e.currentTarget);

        // The first click of this double click has just placed the gate
        const last = this.lastPlacement;
        if (last && last.qubit === qubit && last.column === column && Date.now() - last.time < 600) return;

        this.removeGate(qubit, column);
    }

    handleSlotKey(e) {
        const slot = e.currentTarget;
        const [qubit, column] = this.getSlotPosition(slot);
        const moves = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };

        if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            this.removeGate(qubit, column);
        } else if (moves[e.key]) {
            e.preventDefault();
            const next = this.getSlot(qubit + moves[e.key][0], column + moves[e.key][1]);
            if (next) next.focus();
        } else {
            this.handleActivationKey(e, () => this.handleSlotClick(e));
        }
    }

    getSlot(qubit, column) {
        return this.container.querySelector(`.gate-slot[data-qubit="${qubit}"][data-column="${column}"]`);
    }

    placeGate(gateName, qubit, column) {
        // Use GatePlacementManager to determine gate placement
        const placement = this.gatePlacementManager.determinePlacement(
            gateName,
            qubit,
            this.options.qubits,
            {
                promptFunction: (message, defaultValue) => prompt(message, defaultValue),
                errorCallback: (error) => this.showNotification(error, 'error')
            }
        );

        // User cancelled
        if (!placement) return;

        // Apply gate placements to grid, gates that are in the way are replaced
        placement.placements.forEach(({ qubit }) => this.clearCells(qubit, column));
        placement.placements.forEach(({ qubit, data }) => {
            this.gateGrid[qubit][column] = data;
            this.updateSlot(qubit, column);
        });

        // Draw connections for multi-qubit gates
        this.redrawConnections();

        // Notify circuit change
        this.notifyChange();
    }

    removeGate(qubit, column) {
        if (!this.gateGrid[qubit][column]) return;

        this.clearCells(qubit, column);
        this.redrawConnections();
        this.notifyChange();
    }

    /**
     * Empty all grid cells of the gate at a position
     */
    clearCells(qubit, column) {
        this.getGateQubits(qubit, column).forEach(q => {
            this.gateGrid[q][column] = null;
            this.updateSlot(q, column);
        });
    }

    /**
     * Get all qubits of the gate at a position
     */
    getGateQubits(qubit, column) {
        const gate = this.gateGrid[qubit][column];
        if (!gate) return [];

        const linked = gate.isBarrier
            ? this.gateGrid.map((_, q) => q)
            : [gate.target, gate.source, gate.control2, ...(gate.sources || [])];
        const isPart = q => this.gateGrid[q] && this.gateGrid[q][column] && this.gateGrid[q][column].name === gate.name;
        return [...new Set([qubit, ...linked.filter(isPart)])];
    }

    notifyChange() {
        if (this.options.onCircuitChange) {
            this.options.onCircuitChange(this.buildCircuit());
        }
    }

    updateSlot(qubit, column) {
        const slot = this.getSlot(qubit, column);
        if (!slot) return;

        const gate = this.gateGrid[qubit][column];
        slot.className = 'gate-slot';
        slot.textContent = '';

        let description = 'empty';
        if (gate) {
            const symbol = this.getSlotSymbol(gate);
            slot.textContent = symbol.text;
            slot.classList.add('occupied', `gate-${gate.name.toLowerCase()}`);
            if (symbol.className) slot.classList.add(symbol.className);
            description = this.describeGate(gate);
        }
        slot.title = gate ? description : '';
        slot.setAttribute('aria-label', `Qubit ${qubit}, column ${column}: ${description}`);
    }

    /**
     * Get the text and style of a grid cell, for example ● for a control
     */
    getSlotSymbol(gate) {
        const name = GateMapper.normalizeGateName(gate.name);
        if (name === 'barrier') return { text: '║', className: 'barrier-gate' };
        if (gate.control === undefined) return { text: gate.name };

        // Connectors are listed in the order of the qubits: controls first, target last
        const { connectors, label } = QuantumGates.getGate(name).drawingInfo;
        const position = gate.control === false ? connectors.length - 1 : gate.source === undefined ? 0 : 1;
        switch (connectors[position]) {
            case 'dot':
                return { text: '●', className: 'cnot-control' };
            case 'not':
                return { text: '⊕', className: 'cnot-target' };
            case 'x':
                return { text: name === 'iswap' ? 'i×' : '×', className: 'cnot-target' };
            default:
                return { text: label.replace(/^C/, ''), className: 'cnot-target' };
        }
    }

    /**
     * Describe a grid cell in words, with the angles and the other qubits
     */
    describeGate(gate) {
        let text = GateMapper.getDisplayName(GateMapper.normalizeGateName(gate.name));
        const params = gate.params ? Object.values(gate.params) : gate.param !== undefined ? [gate.param] : [];
        if (params.length > 0) {
            text += `(${params.map(value => this.formatAngle(value)).join(', ')})`;
        }
        const others = [gate.source, ...(gate.sources || []), gate.control2, gate.target].filter(q => q !== undefined);
        if (others.length > 0) {
            text += ` with ${others.map(q => `q${q}`).join(' and ')}`;
        }
        return text;
    }

    formatAngle(value) {
        try {
            return this.circuitSerializer.qasmTranspiler.formatParameter(value);
        } catch (error) {
            return String(value);
        }
    }

    /**
     * Draw the lines between the qubits of all multi-qubit gates
     */
    redrawConnections() {
        this.container.querySelectorAll('.connection-line').forEach(line => line.remove());

        for (let col = 0; col < this.options.depth; col++) {
            const done = new Set();
            for (let q = 0; q < this.options.qubits; q++) {
                if (done.has(q)) continue;
                const qubits = this.getGateQubits(q, col);
                qubits.forEach(other => done.add(other));
                if (qubits.length > 1) {
                    this.drawConnection(Math.min(...qubits), Math.max(...qubits), col);
                }
            }
        }
    }

    drawConnection(topQubit, bottomQubit, column) {
        const canvas = this.container.querySelector('.circuit-canvas');
        const topSlot = this.getSlot(topQubit, column);
        const bottomSlot = this.getSlot(bottomQubit, column);
        if (!canvas || !canvas.offsetWidth || !topSlot || !bottomSlot) return;

        const topPosition = this.getOffsetIn(canvas, topSlot);
        const bottomPosition = this.getOffsetIn(canvas, bottomSlot);

        const line = document.createElement('div');
        line.className = 'connection-line';
        line.dataset.column = column;
        line.style.left = `${topPosition.left + topSlot.offsetWidth / 2 - 1}px`;
        line.style.top = `${topPosition.top + topSlot.offsetHeight}px`;
        line.style.height = `${bottomPosition.top - topPosition.top - topSlot.offsetHeight}px`;

        canvas.appendChild(line);
    }

    /**
     * Get the position of an element inside the canvas (not changed by scrolling or animations)
     */
    getOffsetIn(canvas, element) {
        let left = 0;
        let top = 0;
        for (let node = element; node && node !== canvas; node = node.offsetParent) {
            left += node.offsetLeft;
            top += node.offsetTop;
        }
        return { left, top };
    }

    getGateInfo(gateName) {
        // Delegate to GatePlacementManager
        return this.gatePlacementManager.getGateInfo(gateName);
    }

    parseAngle(angleStr) {
        // Delegate to GatePlacementManager
        return this.gatePlacementManager.parseAngle(angleStr);
    }

    buildCircuit() {
        // Delegate to CircuitBuilder
        const circuit = this.circuitBuilder.buildCircuitFromGrid(
            this.gateGrid,
            this.options.qubits,
            this.options.depth
        );

        this.circuit = circuit;
        return circuit;
    }

    runSimulation() {
        try {
            const circuit = this.buildCircuit();
            const results = circuit.run();

            this.displayResults(results, circuit);

            this.showNotification('Simulation completed successfully', 'success');
        } catch (error) {
            this.showNotification(`Simulation error: ${error.message}`, 'error');
            console.error(error);
        }
    }

    displayResults(results, circuit) {
        // Use the new quantum visualizer for all results display
        if (this.visualizer) {
            this.visualizer.displayResults(results, circuit);
        }
    }

    clearCircuit() {
        this.initializeGrid();
        this.circuit = new QuantumCircuit(this.options.qubits, this.options.qubits);

        // Clear all slots and connections
        this.loadCircuitFromGrid();

        // Hide visualizer
        if (this.visualizer) {
            this.visualizer.hide();
        }

        this.notifyChange();

        this.showNotification('Circuit cleared', 'success');
    }

    exportQASM() {
        try {
            const circuit = this.buildCircuit();
            const qasm = this.circuitSerializer.toQASM(circuit);
            this.fileExporter.downloadAsQASM(qasm, 'circuit.qasm');
            this.showNotification('QASM exported successfully', 'success');
        } catch (error) {
            this.showNotification(`Export error: ${error.message}`, 'error');
        }
    }

    exportCircuitJSON(asObject = false) {
        try {
            const circuit = this.buildCircuit();
            const circuitData = {
                qubits: this.options.qubits,
                depth: this.options.depth,
                gateGrid: this.gateGrid,
                circuit: circuit.toJSON ? circuit.toJSON() : null
            };

            if (asObject) {
                return circuitData;
            }

            this.fileExporter.downloadAsJSON(circuitData, 'circuit.json');
            this.showNotification('Circuit exported as JSON', 'success');
        } catch (error) {
            this.showNotification(`Export error: ${error.message}`, 'error');
        }
    }

    importCircuitJSON(jsonData) {
        try {
            const circuitData = (typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData) || {};

            // Accepted are files of this editor (with the gate grid), files of
            // CircuitSerializer and the plain result of circuit.toJSON()
            const gateGrid = circuitData.type === 'gate-grid' ? circuitData.gates : circuitData.gateGrid;
            if (Array.isArray(gateGrid) && gateGrid.length > 0) {
                const depth = Math.max(1, circuitData.depth || circuitData.numDepth || 0, ...gateGrid.map(row => row.length));
                const grid = gateGrid.map(row => Array.from({ length: depth }, (_, col) =>
                    row[col] ? JSON.parse(JSON.stringify(row[col])) : null));

                const { valid, errors } = this.circuitBuilder.validateGateGrid(grid, grid.length, depth);
                if (!valid) throw new Error(errors[0]);
                this.setGrid(grid, grid.length, depth);
            } else if (circuitData.circuit || circuitData.gates) {
                this.setCircuit(QuantumCircuit.fromJSON(circuitData.circuit || circuitData));
            } else {
                this.showNotification('Invalid circuit data: no gateGrid or circuit found', 'warning');
                return;
            }

            this.notifyChange();
            this.showNotification('Circuit loaded successfully', 'success');
        } catch (error) {
            this.showNotification(`Import error: ${error.message}`, 'error');
            console.error('Circuit import error:', error);
        }
    }

    importQASMCode(qasmCode) {
        this.setCircuit(this.circuitSerializer.fromQASM(qasmCode));
        this.notifyChange();
        this.showNotification('QASM imported successfully', 'success');
    }

    async importQASM() {
        try {
            const result = await this.fileImporter.loadFromFile('.qasm,.txt,.json');

            // Check file extension
            if (result.filename.toLowerCase().endsWith('.json')) {
                this.importCircuitJSON(result.content);
            } else {
                this.importQASMCode(result.content);
            }
        } catch (error) {
            // User cancelled or error occurred
            if (error.message !== 'File selection cancelled') {
                this.showNotification(`Import error: ${error.message}`, 'error');
            }
        }
    }

    updateQubits(newQubits) {
        if (!Number.isInteger(newQubits) || newQubits < 1 || newQubits > MAX_QUBITS) {
            this.showNotification(`Number of qubits must be between 1 and ${MAX_QUBITS}`, 'error');
            this.container.querySelector('.qubit-count-input').value = this.options.qubits;
            return;
        }

        this.resizeGrid(newQubits, this.options.depth);
    }

    updateDepth(newDepth) {
        if (!Number.isInteger(newDepth) || newDepth < 1 || newDepth > MAX_DEPTH) {
            this.showNotification(`Circuit depth must be between 1 and ${MAX_DEPTH}`, 'error');
            this.container.querySelector('.depth-input').value = this.options.depth;
            return;
        }

        this.resizeGrid(this.options.qubits, newDepth);
    }

    /**
     * Change the size of the circuit, gates that still fit are kept
     */
    resizeGrid(qubits, depth) {
        let removed = 0;
        for (let q = 0; q < this.options.qubits; q++) {
            for (let col = 0; col < this.options.depth; col++) {
                const gate = this.gateGrid[q][col];
                if (gate && (col >= depth || (q >= qubits && !gate.isBarrier))) {
                    this.clearCells(q, col);
                    removed++;
                }
            }
        }

        const gateGrid = Array.from({ length: qubits }, (_, q) =>
            Array.from({ length: depth }, (_, col) => this.gateGrid[q]?.[col] || null));
        this.setGrid(gateGrid, qubits, depth);
        this.notifyChange();

        if (removed > 0) {
            this.showNotification(`${removed} gate${removed > 1 ? 's' : ''} outside of the new size removed`, 'warning');
        }
    }

    /**
     * Show a gate grid
     */
    setGrid(gateGrid, qubits, depth) {
        if (qubits > MAX_QUBITS) {
            throw new Error(`The editor supports up to ${MAX_QUBITS} qubits, the circuit has ${qubits}`);
        }
        this.circuit = this.circuitBuilder.buildCircuitFromGrid(gateGrid, qubits, depth);
        this.options.qubits = qubits;
        this.options.depth = depth;
        this.gateGrid = gateGrid;
        this.rebuild();
    }

    loadCircuitFromGrid() {
        // Reload gates from gateGrid after render
        for (let q = 0; q < this.options.qubits; q++) {
            for (let col = 0; col < this.options.depth; col++) {
                this.updateSlot(q, col);
            }
        }

        // Redraw connections for multi-qubit gates
        this.redrawConnections();
    }

    showNotification(message, type = 'info') {
        showNotification(message, type);
    }

    /**
     * Stop watching the page, for example before the container is removed
     */
    destroy() {
        this.resizeObserver.disconnect();
        if (this.visualizer) {
            this.visualizer.destroy();
        }
    }

    getCircuit() {
        return this.buildCircuit();
    }

    setCircuit(circuit) {
        const { gateGrid, numQubits, numDepth } = this.circuitBuilder.buildGridFromCircuit(circuit);
        const depth = Math.max(numDepth, this.options.depth);
        gateGrid.forEach(row => {
            while (row.length < depth) row.push(null);
        });
        this.setGrid(gateGrid, numQubits, depth);
    }
}

// Make CircuitComponent available globally
window.CircuitComponent = CircuitComponent;
