/**
 * Unified Quantum Visualization Component
 * Displays: Probability graphs, State vector, Unitary matrix, QASM code, Bloch spheres, Circuit metrics
 * Can be instantiated in Circuit Simulator, Network Simulator, and JS Sandbox
 */

import { BlochSphereCalculator } from '../../lib/utils/BlochSphereCalculator.js';
import { CircuitMetrics } from '../../lib/utils/CircuitMetrics.js';
import { showNotification } from '../utils/Notifications.js';

// More bars or lines than this cannot be read and slow the page down
const MAX_CHART_STATES = 1024;
const MAX_LISTED_STATES = 256;

// Direction from which the Bloch spheres are seen
const BLOCH_AZIMUTH = 20 * Math.PI / 180;
const BLOCH_ELEVATION = 15 * Math.PI / 180;

const CHART_TEXT_COLOR = '#475569';
const CHART_GRID_COLOR = 'rgba(15, 23, 42, 0.1)';

class QuantumVisualizer {
    constructor(containerId, options = {}) {
        this.containerId = containerId;
        this.container = document.getElementById(containerId);

        if (!this.container) {
            console.error(`Container ${containerId} not found`);
            return;
        }

        // Configuration options
        this.options = {
            chartColor: options.chartColor || 'rgba(59, 130, 246, 0.6)',
            chartBorderColor: options.chartBorderColor || 'rgba(59, 130, 246, 1)',
            showToggle: options.showToggle !== false,
            ...options
        };

        this.showAllBases = false;
        this.chartInstance = null;
        this.outdatedTabs = new Set(); // Tabs that do not show the current results yet

        // Initialize utility modules
        this.blochSphereCalculator = new BlochSphereCalculator();
        this.circuitMetrics = new CircuitMetrics();

        this.initializeHTML();
    }

    /**
     * Initialize the HTML structure for the visualizer
     */
    initializeHTML() {
        this.container.innerHTML = `
            <div class="quantum-visualizer">
                <h3 class="section-title">Quantum State Visualization</h3>

                <p class="viz-note" hidden></p>

                <!-- Tab Navigation -->
                <div class="visualizer-tabs">
                    <button class="visualizer-tab active" data-viz-tab="probabilities">Probabilities</button>
                    <button class="visualizer-tab" data-viz-tab="state-vector">State & Unitary</button>
                    <button class="visualizer-tab" data-viz-tab="bloch">Bloch Spheres</button>
                    <button class="visualizer-tab" data-viz-tab="qasm">QASM Code</button>
                    <button class="visualizer-tab" data-viz-tab="metrics">Circuit Metrics</button>
                </div>

                <!-- Tab Content -->
                <div class="visualizer-content">
                    <!-- Probabilities Tab -->
                    <div id="${this.containerId}-probabilities" class="viz-content active">
                        <div class="viz-header">
                            <h4>Measurement Probabilities</h4>
                            ${this.options.showToggle ? `
                                <button class="btn btn-secondary btn-small toggle-prob-btn">
                                    Show All Bases
                                </button>
                            ` : ''}
                        </div>
                        <div class="chart-container">
                            <canvas id="${this.containerId}-prob-chart" role="img" aria-label="Probability of each state"></canvas>
                            <div class="probability-bars" id="${this.containerId}-prob-bars" hidden></div>
                        </div>
                        <p class="chart-note" id="${this.containerId}-prob-note" hidden></p>
                    </div>

                    <!-- State Vector & Unitary Matrix Tab -->
                    <div id="${this.containerId}-state-vector" class="viz-content">
                        <div class="state-unitary-container">
                            <!-- State Vector Section -->
                            <div class="state-section">
                                <h4>State Vector</h4>
                                <div class="state-vector-display" id="${this.containerId}-state-display"></div>
                            </div>

                            <!-- Unitary Matrix Section -->
                            <div class="unitary-section">
                                <h4>Unitary Matrix</h4>
                                <div class="unitary-matrix-display" id="${this.containerId}-unitary-display"></div>
                            </div>
                        </div>
                    </div>

                    <!-- Bloch Spheres Tab -->
                    <div id="${this.containerId}-bloch" class="viz-content">
                        <div class="viz-header">
                            <h4>Bloch Sphere Representation</h4>
                            <div class="bloch-info">
                                <span class="info-icon" title="Individual qubit states extracted via partial trace">ⓘ</span>
                                <span class="bloch-note">Entangled qubits appear near the center</span>
                            </div>
                        </div>
                        <canvas id="${this.containerId}-bloch-canvas" class="bloch-canvas" width="900" height="700" role="img"></canvas>
                    </div>

                    <!-- QASM Code Tab -->
                    <div id="${this.containerId}-qasm" class="viz-content">
                        <div class="viz-header">
                            <h4>OpenQASM 3.0 Code</h4>
                            <button class="btn btn-secondary btn-small copy-qasm-btn">Copy to Clipboard</button>
                        </div>
                        <pre class="qasm-output" id="${this.containerId}-qasm-output"></pre>
                    </div>

                    <!-- Circuit Metrics Tab -->
                    <div id="${this.containerId}-metrics" class="viz-content">
                        <h4>Circuit Parameters</h4>
                        <div class="metrics-grid" id="${this.containerId}-metrics-grid">
                            <!-- Metrics will be dynamically populated -->
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.attachEventListeners();
    }

    /**
     * Attach event listeners for tab switching and buttons
     */
    attachEventListeners() {
        // Tab switching
        const tabs = this.container.querySelectorAll('.visualizer-tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTab = tab.getAttribute('data-viz-tab');
                this.switchTab(targetTab);
            });
        });

        // Probability toggle button
        const toggleBtn = this.container.querySelector('.toggle-prob-btn');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                this.showAllBases = !this.showAllBases;
                toggleBtn.textContent = this.showAllBases ? 'Show Non-Zero Only' : 'Show All Bases';
                this.updateProbabilityChart();
            });
        }

        // Copy QASM button
        const copyBtn = this.container.querySelector('.copy-qasm-btn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                const qasmText = this.container.querySelector(`#${this.containerId}-qasm-output`).textContent;
                // The clipboard is missing on pages without https
                Promise.resolve()
                    .then(() => navigator.clipboard.writeText(qasmText))
                    .then(() => this.showNotification('QASM code copied to clipboard', 'success'))
                    .catch(() => this.showNotification('The browser does not allow copying here, please select the code', 'error'));
            });
        }
    }

    /**
     * Switch between visualization tabs
     */
    switchTab(tabName) {
        // Update tab buttons
        const tabs = this.container.querySelectorAll('.visualizer-tab');
        tabs.forEach(tab => {
            tab.classList.toggle('active', tab.getAttribute('data-viz-tab') === tabName);
        });

        // Update content
        const contents = this.container.querySelectorAll('.viz-content');
        contents.forEach(content => {
            content.classList.toggle('active', content.id === `${this.containerId}-${tabName}`);
        });

        this.updateTab(tabName);
    }

    /**
     * Show the current results in a tab if it does not show them yet
     */
    updateTab(tabName) {
        if (!this.outdatedTabs.delete(tabName)) return;

        const results = this.currentResults;
        switch (tabName) {
            case 'probabilities':
                this.displayProbabilities(results.probabilities);
                break;
            case 'state-vector':
                this.displayStateVector(results.stateVector, results.numQubits);
                this.displayUnitaryMatrix(results.unitaryMatrix, this.getMissingUnitaryReason(results));
                break;
            case 'bloch':
                this.displayBlochSpheres(results.stateVector, results.numQubits);
                break;
            case 'qasm':
                this.displayQASM(this.currentCircuit);
                break;
            case 'metrics':
                this.displayMetrics(this.currentCircuit, results);
                break;
        }
    }

    getMissingUnitaryReason(results) {
        if (results.midCircuitMeasurement) return 'A circuit with a measurement in the middle has no unitary matrix';
        if (results.numQubits > 10) return `The unitary matrix of ${results.numQubits} qubits is too large to show`;
        return 'Unitary matrix not available';
    }

    /**
     * Main display method - shows all visualizations for a quantum simulation result
     */
    displayResults(results, circuit = null) {
        if (!results) {
            console.error('No results to display');
            return;
        }

        this.currentResults = results;
        this.currentCircuit = circuit;

        // Show the visualizer
        this.container.style.display = 'block';

        const note = this.container.querySelector('.viz-note');
        note.hidden = !results.midCircuitMeasurement;
        note.textContent = 'This circuit goes on after a measurement. The probabilities cover all outcomes, ' +
            'the state vector and the Bloch spheres show the state after one random outcome.';

        // The open tab is updated now, the others when they are opened
        const tabs = [...this.container.querySelectorAll('.visualizer-tab')];
        this.outdatedTabs = new Set(tabs.map(tab => tab.getAttribute('data-viz-tab')));
        this.updateTab(tabs.find(tab => tab.classList.contains('active')).getAttribute('data-viz-tab'));
    }

    /**
     * Display probability histogram with binary state labels
     */
    displayProbabilities(probabilities) {
        if (!probabilities) return;

        const canvas = document.getElementById(`${this.containerId}-prob-chart`);
        if (!canvas) return;

        // Determine number of qubits
        const numStates = Object.keys(probabilities).length;
        const numQubits = Math.ceil(Math.log2(numStates));

        // All basis states, or only those with non-zero probability
        const allStates = Object.keys(probabilities)
            .map(Number)
            .filter(key => this.showAllBases || probabilities[key] > 1e-10);

        let states = allStates;
        if (allStates.length > MAX_CHART_STATES) {
            states = [...allStates].sort((a, b) => probabilities[b] - probabilities[a]).slice(0, MAX_CHART_STATES);
        }
        states.sort((a, b) => a - b);

        const note = document.getElementById(`${this.containerId}-prob-note`);
        note.hidden = states.length === allStates.length;
        note.textContent = `The ${states.length} most probable of ${allStates.length} states are shown`;

        const labels = states.map(state => '|' + state.toString(2).padStart(numQubits, '0') + '⟩');
        const data = states.map(state => probabilities[state] || 0);

        // Destroy previous chart
        if (this.chartInstance) {
            this.chartInstance.destroy();
            this.chartInstance = null;
        }

        // Chart.js comes from a CDN, without it the bars are plain HTML
        const hasChart = typeof Chart !== 'undefined';
        const bars = document.getElementById(`${this.containerId}-prob-bars`);
        canvas.hidden = !hasChart;
        bars.hidden = hasChart;
        bars.innerHTML = hasChart ? '' : labels.map((label, i) => `
            <div class="probability-bar">
                <span class="state-label">${label}</span>
                <span class="probability-track">
                    <span class="probability-fill" style="width: ${data[i] * 100}%; background: ${this.options.chartBorderColor}"></span>
                </span>
                <span>${data[i].toFixed(4)}</span>
            </div>
        `).join('');
        if (!hasChart) return;

        // Create new chart
        const ctx = canvas.getContext('2d');
        this.chartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Probability',
                    data: data,
                    backgroundColor: this.options.chartColor,
                    borderColor: this.options.chartBorderColor,
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 1,
                        title: {
                            display: true,
                            text: 'Probability',
                            color: CHART_TEXT_COLOR,
                            font: { size: 14 }
                        },
                        ticks: { color: CHART_TEXT_COLOR },
                        grid: { color: CHART_GRID_COLOR }
                    },
                    x: {
                        title: {
                            display: true,
                            text: 'Quantum State',
                            color: CHART_TEXT_COLOR,
                            font: { size: 14 }
                        },
                        ticks: { color: CHART_TEXT_COLOR, font: { size: 11 } },
                        grid: { color: CHART_GRID_COLOR }
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        callbacks: {
                            label: (context) => `Probability: ${context.parsed.y.toFixed(4)}`
                        }
                    }
                }
            }
        });
    }

    /**
     * Update probability chart (for toggle)
     */
    updateProbabilityChart() {
        if (this.currentResults && this.currentResults.probabilities) {
            this.displayProbabilities(this.currentResults.probabilities);
        }
    }

    /**
     * Display state vector
     */
    displayStateVector(stateVector, numQubits) {
        const display = document.getElementById(`${this.containerId}-state-display`);
        if (!display || !stateVector) return;

        let html = '<div class="state-vector-list">';
        let count = 0;

        stateVector.forEach((amplitude, index) => {
            const magnitude = Math.hypot(amplitude.re, amplitude.im);
            if (magnitude <= 1e-10 || ++count > MAX_LISTED_STATES) return;

            const binaryState = index.toString(2).padStart(numQubits, '0');
            const phase = Math.atan2(amplitude.im, amplitude.re);
            html += `
                <div class="state-vector-item">
                    <span class="state-label">|${binaryState}⟩:</span>
                    <span class="state-value">
                        ${this.formatComplex(amplitude.re, amplitude.im)}
                    </span>
                    <span class="state-meta">
                        |α|=${magnitude.toFixed(4)}, φ=${this.toFixed(phase * 180 / Math.PI, 2)}°
                    </span>
                </div>
            `;
        });

        if (count > MAX_LISTED_STATES) {
            html += `<p class="chart-note">${count - MAX_LISTED_STATES} more states are not shown</p>`;
        }
        html += '</div>';
        display.innerHTML = html;
    }

    /**
     * Display unitary matrix
     */
    displayUnitaryMatrix(unitaryMatrix, missingReason = 'Unitary matrix not available') {
        const display = document.getElementById(`${this.containerId}-unitary-display`);
        if (!display) return;

        if (!unitaryMatrix || unitaryMatrix.length === 0) {
            display.innerHTML = `<p class="no-data">${missingReason}</p>`;
            return;
        }

        const dim = unitaryMatrix.length;
        let html = '<div class="unitary-matrix-table"><table class="matrix-table">';

        // Header row
        html += '<thead><tr><th></th>';
        for (let j = 0; j < Math.min(dim, 8); j++) {
            html += `<th>${j}</th>`;
        }
        if (dim > 8) html += '<th>...</th>';
        html += '</tr></thead><tbody>';

        // Matrix rows (limit to 8x8 for display)
        for (let i = 0; i < Math.min(dim, 8); i++) {
            html += `<tr><th>${i}</th>`;
            for (let j = 0; j < Math.min(dim, 8); j++) {
                const element = unitaryMatrix[i][j];
                html += `<td>${this.formatComplex(element.re, element.im, true)}</td>`;
            }
            if (dim > 8) html += '<td>...</td>';
            html += '</tr>';
        }

        if (dim > 8) {
            html += '<tr><th>...</th>';
            for (let j = 0; j < Math.min(dim, 8); j++) {
                html += '<td>...</td>';
            }
            html += '</tr>';
        }

        html += '</tbody></table></div>';
        html += `<p class="matrix-info">Matrix dimension: ${dim}×${dim}</p>`;

        display.innerHTML = html;
    }

    /**
     * Display Bloch spheres using partial trace
     */
    displayBlochSpheres(stateVector, numQubits) {
        const canvas = document.getElementById(`${this.containerId}-bloch-canvas`);
        if (!canvas || !stateVector || !numQubits) return;

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const vectors = this.blochSphereCalculator.computeAllBlochVectors(stateVector, numQubits);
        canvas.setAttribute('aria-label', 'Bloch vectors: ' + vectors.map(({ qubitIndex, x, y, z }) =>
            `q${qubitIndex} x ${this.toFixed(x, 2)}, y ${this.toFixed(y, 2)}, z ${this.toFixed(z, 2)}`).join('; '));

        if (numQubits === 1) {
            this.renderSingleBlochSphere(ctx, stateVector, 0, canvas.width / 2, canvas.height / 2, 200);
        } else {
            this.renderMultiQubitBlochSpheres(ctx, stateVector, numQubits, canvas.width, canvas.height);
        }
    }

    /**
     * Render multiple Bloch spheres in a grid layout
     */
    renderMultiQubitBlochSpheres(ctx, stateVector, numQubits, width, height) {
        // Calculate grid layout
        const cols = Math.ceil(Math.sqrt(numQubits));
        const rows = Math.ceil(numQubits / cols);

        const sphereWidth = width / cols;
        const sphereHeight = height / rows;
        // Leave room for the labels above and below
        const radius = Math.min(sphereWidth * 0.35, sphereHeight * 0.35, sphereHeight / 2 - 42);

        // Render each qubit's Bloch sphere
        for (let i = 0; i < numQubits; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const centerX = col * sphereWidth + sphereWidth / 2;
            const centerY = row * sphereHeight + sphereHeight / 2;

            this.renderSingleBlochSphere(ctx, stateVector, i, centerX, centerY, radius, numQubits);
        }
    }

    /**
     * Render a single Bloch sphere for one qubit
     */
    renderSingleBlochSphere(ctx, stateVector, qubitIndex, centerX, centerY, radius, totalQubits = 1) {
        // Extract single qubit state using partial trace (reduced density matrix)
        const reducedState = this.computeReducedDensityMatrix(stateVector, qubitIndex, totalQubits);

        // Calculate Bloch vector from reduced density matrix
        const blochVector = this.densityMatrixToBlochVector(reducedState);

        // Draw sphere components
        this.draw3DSphere(ctx, centerX, centerY, radius);
        this.drawLatitudeCircles(ctx, centerX, centerY, radius);
        this.drawLongitudeLines(ctx, centerX, centerY, radius);
        this.draw3DAxes(ctx, centerX, centerY, radius);
        this.drawStateVector(ctx, centerX, centerY, radius, blochVector.x, blochVector.y, blochVector.z);
        this.drawBlochLabels(ctx, centerX, centerY, radius, `q${qubitIndex}`);
    }

    /**
     * Compute reduced density matrix using partial trace
     * This is the CORRECT way to extract individual qubit states from multi-qubit systems
     */
    computeReducedDensityMatrix(stateVector, qubitIndex, totalQubits) {
        // Delegate to BlochSphereCalculator
        return this.blochSphereCalculator.computeReducedDensityMatrix(stateVector, qubitIndex, totalQubits);
    }

    /**
     * Convert reduced density matrix to Bloch vector (x, y, z)
     * Uses Pauli matrix decomposition: ρ = (I + x*σ_x + y*σ_y + z*σ_z) / 2
     */
    densityMatrixToBlochVector(rho) {
        // Delegate to BlochSphereCalculator
        return this.blochSphereCalculator.densityMatrixToBlochVector(rho);
    }

    /**
     * Draw 3D sphere with gradient shading
     */
    draw3DSphere(ctx, centerX, centerY, radius) {
        // Create radial gradient for 3D lighting effect
        const gradient = ctx.createRadialGradient(
            centerX - radius * 0.3, centerY - radius * 0.3, radius * 0.1,
            centerX, centerY, radius
        );
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
        gradient.addColorStop(0.5, 'rgba(200, 220, 240, 0.15)');
        gradient.addColorStop(1, 'rgba(100, 150, 200, 0.08)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.fill();

        // Outer circle
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    /**
     * Get the position on the canvas of a point in the Bloch sphere,
     * x points to the right, y to the back and z upwards
     */
    projectBlochPoint(centerX, centerY, radius, x, y, z) {
        const depth = y * Math.cos(BLOCH_AZIMUTH) - x * Math.sin(BLOCH_AZIMUTH);
        return {
            x: centerX + radius * (x * Math.cos(BLOCH_AZIMUTH) + y * Math.sin(BLOCH_AZIMUTH)),
            y: centerY - radius * (z * Math.cos(BLOCH_ELEVATION) + depth * Math.sin(BLOCH_ELEVATION))
        };
    }

    /**
     * Draw latitude circles with perspective
     */
    drawLatitudeCircles(ctx, centerX, centerY, radius) {
        const latitudes = [-60, -30, 0, 30, 60];
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;

        latitudes.forEach(lat => {
            const latRad = lat * Math.PI / 180;
            const r = Math.cos(latRad) * radius;
            const yOffset = -Math.sin(latRad) * radius * Math.cos(BLOCH_ELEVATION);

            ctx.beginPath();
            ctx.ellipse(centerX, centerY + yOffset, r, r * Math.sin(BLOCH_ELEVATION), 0, 0, 2 * Math.PI);
            ctx.stroke();
        });
    }

    /**
     * Draw longitude lines
     */
    drawLongitudeLines(ctx, centerX, centerY, radius) {
        const longitudes = [0, 45, 90, 135];
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;

        longitudes.forEach(lon => {
            const phi = lon * Math.PI / 180;
            ctx.beginPath();
            for (let step = 0; step <= 72; step++) {
                const theta = step * Math.PI / 36;
                const point = this.projectBlochPoint(centerX, centerY, radius,
                    Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta));
                ctx.lineTo(point.x, point.y);
            }
            ctx.stroke();
        });
    }

    /**
     * Draw 3D coordinate axes
     */
    draw3DAxes(ctx, centerX, centerY, radius) {
        const axes = [
            { direction: [1, 0, 0], color: '#ef4444', dash: [] },     // X-axis (red)
            { direction: [0, 1, 0], color: '#10b981', dash: [] },     // Y-axis (green)
            { direction: [0, 0, 1], color: '#3b82f6', dash: [5, 5] }  // Z-axis (blue, dashed)
        ];

        axes.forEach(({ direction, color, dash }) => {
            const start = this.projectBlochPoint(centerX, centerY, radius, ...direction.map(value => -value));
            const end = this.projectBlochPoint(centerX, centerY, radius, ...direction);

            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.setLineDash(dash);
            ctx.beginPath();
            ctx.moveTo(start.x, start.y);
            ctx.lineTo(end.x, end.y);
            ctx.stroke();
            ctx.setLineDash([]);
            this.drawArrowHead(ctx, end.x, end.y, Math.atan2(end.y - start.y, end.x - start.x), color);
        });
    }

    /**
     * Draw arrow head
     */
    drawArrowHead(ctx, x, y, angle, color) {
        const size = 8;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - size * Math.cos(angle - Math.PI / 6), y - size * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x - size * Math.cos(angle + Math.PI / 6), y - size * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
    }

    /**
     * Draw state vector on Bloch sphere
     */
    drawStateVector(ctx, centerX, centerY, radius, x, y, z) {
        const { x: vecX, y: vecY } = this.projectBlochPoint(centerX, centerY, radius, x, y, z);

        // Shadow for depth
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(centerX + 2, centerY + 2);
        ctx.lineTo(vecX + 2, vecY + 2);
        ctx.stroke();

        // Main vector (orange)
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(vecX, vecY);
        ctx.stroke();

        // State point with glow
        const pointGradient = ctx.createRadialGradient(vecX, vecY, 0, vecX, vecY, 10);
        pointGradient.addColorStop(0, '#f59e0b');
        pointGradient.addColorStop(0.5, 'rgba(245, 158, 11, 0.6)');
        pointGradient.addColorStop(1, 'rgba(245, 158, 11, 0)');

        ctx.fillStyle = pointGradient;
        ctx.beginPath();
        ctx.arc(vecX, vecY, 10, 0, 2 * Math.PI);
        ctx.fill();

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(vecX, vecY, 5, 0, 2 * Math.PI);
        ctx.fill();
    }

    /**
     * Draw labels on Bloch sphere
     */
    drawBlochLabels(ctx, centerX, centerY, radius, qubitLabel) {
        ctx.fillStyle = CHART_TEXT_COLOR;
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';

        // Axis labels
        ctx.fillText('|0⟩', centerX, centerY - radius - 10);
        ctx.fillText('|1⟩', centerX, centerY + radius + 20);
        const labels = [['|+⟩', 1, 0], ['|−⟩', -1, 0], ['|+i⟩', 0, 1], ['|−i⟩', 0, -1]];
        labels.forEach(([label, x, y]) => {
            const point = this.projectBlochPoint(centerX, centerY, radius, x, y, 0);
            const side = Math.sign(point.x - centerX) * 22;
            ctx.fillText(label, point.x + side, point.y + 5);
        });

        // Qubit label
        ctx.font = 'bold 16px Arial';
        ctx.fillText(qubitLabel, centerX, centerY - radius - 30);
    }

    /**
     * Display QASM code
     */
    displayQASM(circuit) {
        const display = document.getElementById(`${this.containerId}-qasm-output`);
        if (!display) return;

        // Try to get QASM from results first (for Sandbox), then from circuit
        let qasmCode;
        if (this.currentResults && this.currentResults.qasm) {
            qasmCode = this.currentResults.qasm;
        } else if (circuit && typeof circuit.qasm === 'function') {
            try {
                qasmCode = circuit.qasm();
            } catch (error) {
                qasmCode = `// Error generating QASM: ${error.message}`;
            }
        } else {
            qasmCode = '// QASM code not available';
        }

        display.textContent = qasmCode;
    }

    /**
     * Display circuit metrics
     */
    displayMetrics(circuit, results) {
        const display = document.getElementById(`${this.containerId}-metrics-grid`);
        if (!display) return;

        const metrics = this.calculateMetrics(circuit, results);

        let html = '';
        for (const [key, value] of Object.entries(metrics)) {
            html += `
                <div class="metric-card">
                    <div class="metric-label">${key}</div>
                    <div class="metric-value">${value}</div>
                </div>
            `;
        }

        display.innerHTML = html;
    }

    /**
     * Calculate circuit metrics (depth, width, cost)
     */
    calculateMetrics(circuit, results) {
        if (!circuit) {
            return {
                'Circuit Depth': 'N/A',
                'Circuit Width': 'N/A',
                'Gate Count': 'N/A',
                'Execution Cost': 'N/A'
            };
        }

        // Delegate to CircuitMetrics module
        const rawMetrics = this.circuitMetrics.calculateAll(circuit);
        return this.circuitMetrics.formatForDisplay(rawMetrics);
    }

    // Keep helper methods for backward compatibility, but delegate to CircuitMetrics
    flattenGates(gates) {
        return this.circuitMetrics.flattenGates(gates);
    }

    calculateCircuitDepth(gates) {
        return this.circuitMetrics.calculateDepth(gates);
    }

    calculateExecutionCost(gates) {
        return this.circuitMetrics.calculateExecutionCost(gates);
    }

    /**
     * Format complex number for display
     */
    formatComplex(re, im, compact = false) {
        const threshold = 1e-10;

        if (Math.abs(im) < threshold) {
            return this.toFixed(re, compact ? 3 : 4);
        }

        if (Math.abs(re) < threshold) {
            return `${this.toFixed(im, compact ? 3 : 4)}i`;
        }

        const sign = im >= 0 ? '+' : '-';
        return compact
            ? `${this.toFixed(re, 2)}${sign}${Math.abs(im).toFixed(2)}i`
            : `${this.toFixed(re, 4)} ${sign} ${Math.abs(im).toFixed(4)}i`;
    }

    /**
     * Format a number with a fixed number of digits, without a sign in front of zero
     */
    toFixed(value, digits) {
        const text = value.toFixed(digits);
        return Number(text) === 0 ? text.replace('-', '') : text;
    }

    /**
     * Show notification message
     */
    showNotification(message, type = 'info') {
        showNotification(message, type);
    }

    /**
     * Hide the visualizer
     */
    hide() {
        this.container.style.display = 'none';
    }

    /**
     * Show the visualizer
     */
    show() {
        this.container.style.display = 'block';
    }

    /**
     * Remove the chart, for example before the container is drawn again
     */
    destroy() {
        if (this.chartInstance) {
            this.chartInstance.destroy();
            this.chartInstance = null;
        }
    }
}

// Make available globally
if (typeof window !== 'undefined') {
    window.QuantumVisualizer = QuantumVisualizer;
}
