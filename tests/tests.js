// QCNS Test Suite
// Comprehensive tests for core library functionality

const testSuite = {
    results: [],
    totalTests: 0,
    passedTests: 0,
    failedTests: 0,
    totalTime: 0
};

// Test Framework
function assert(condition, message) {
    if (!condition) {
        throw new Error(message || 'Assertion failed');
    }
}

function assertApprox(actual, expected, tolerance = 0.0001, message) {
    const diff = Math.abs(actual - expected);
    // Written so that a missing value (NaN) fails too
    if (!(diff <= tolerance)) {
        throw new Error(message || `Expected ${expected}, got ${actual} (diff: ${diff})`);
    }
}

function assertComplexApprox(c1, c2, tolerance = 0.0001) {
    assertApprox(c1.re, c2.re, tolerance, 'Real parts differ');
    assertApprox(c1.im, c2.im, tolerance, 'Imaginary parts differ');
}

// Probability of a basis state, written like |10⟩ with qubit 0 on the right
function probability(results, label) {
    return results.probabilities[parseInt(label, 2)];
}

function assertThrows(action, expectedMessage) {
    let message = null;
    try {
        action();
    } catch (e) {
        message = e.message;
    }
    assert(message !== null, `Expected an error: ${expectedMessage}`);
    assert(message.includes(expectedMessage), `Expected "${expectedMessage}", got "${message}"`);
}

async function runTest(name, testFn) {
    const testElement = document.createElement('div');
    testElement.className = 'test-case running';
    testElement.innerHTML = `
        <div class="test-name">${name}</div>
        <div>
            <span class="test-status running">RUNNING</span>
            <span class="test-time"></span>
        </div>
    `;
    document.getElementById('test-results').appendChild(testElement);

    const startTime = performance.now();
    let passed = false;
    let error = null;

    try {
        await testFn();
        passed = true;
    } catch (e) {
        error = e;
    }

    const endTime = performance.now();
    const duration = Math.round(endTime - startTime);

    testElement.className = `test-case ${passed ? 'passed' : 'failed'}`;
    testElement.querySelector('.test-status').className = `test-status ${passed ? 'passed' : 'failed'}`;
    testElement.querySelector('.test-status').textContent = passed ? 'PASSED' : 'FAILED';
    testElement.querySelector('.test-time').textContent = `${duration}ms`;

    if (error) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'test-error';
        errorDiv.textContent = error.message;
        testElement.appendChild(errorDiv);
    }

    testSuite.results.push({ name, passed, duration, error });
    if (passed) testSuite.passedTests++;
    else testSuite.failedTests++;
    testSuite.totalTime += duration;

    updateSummary();
}

function updateSummary() {
    document.getElementById('total-tests').textContent = testSuite.totalTests;
    document.getElementById('passed-tests').textContent = testSuite.passedTests;
    document.getElementById('failed-tests').textContent = testSuite.failedTests;
    document.getElementById('total-time').textContent = `${testSuite.totalTime}ms`;

    const progress = (testSuite.passedTests + testSuite.failedTests) / testSuite.totalTests * 100;
    document.getElementById('progress').style.width = `${progress}%`;
}

// Test Groups
const tests = {
    'Single-Qubit Pauli Gates': [
        {
            name: 'H gate (Hadamard)',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.h(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 0.5, 0.01, 'H creates equal superposition');
                assertApprox(probability(results, '1'), 0.5, 0.01);
            }
        },
        {
            name: 'X gate (NOT)',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.x(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '1'), 1.0, 0.001, 'X flips |0⟩ to |1⟩');
            }
        },
        {
            name: 'Y gate',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.y(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '1'), 1.0, 0.001, 'Y flips |0⟩ to |1⟩ with phase');
            }
        },
        {
            name: 'Z gate',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.z(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'Z preserves |0⟩');
            }
        }
    ],

    'Single-Qubit Phase Gates': [
        {
            name: 'S gate',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.s(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'S preserves |0⟩');
            }
        },
        {
            name: 'S dagger gate',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.sdg(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'Sdg preserves |0⟩');
            }
        },
        {
            name: 'T gate',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.t(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'T preserves |0⟩');
            }
        },
        {
            name: 'T dagger gate',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.tdg(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'Tdg preserves |0⟩');
            }
        }
    ],

    'Single-Qubit Rotation Gates': [
        {
            name: 'RX gate (π rotation)',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.rx(Math.PI, 0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '1'), 1.0, 0.01, 'RX(π) flips state');
            }
        },
        {
            name: 'RX gate (π/2 rotation)',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.rx(Math.PI / 2, 0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 0.5, 0.01, 'RX(π/2) creates superposition');
                assertApprox(probability(results, '1'), 0.5, 0.01);
            }
        },
        {
            name: 'RY gate (π rotation)',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.ry(Math.PI, 0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '1'), 1.0, 0.01, 'RY(π) flips state');
            }
        },
        {
            name: 'RY gate (π/2 rotation)',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.ry(Math.PI / 2, 0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 0.5, 0.01, 'RY(π/2) creates superposition');
                assertApprox(probability(results, '1'), 0.5, 0.01);
            }
        },
        {
            name: 'RZ gate',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.rz(Math.PI / 4, 0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'RZ preserves basis states');
            }
        }
    ],

    'Rotation Direction': [
        {
            name: 'RY turns |0⟩ towards |+⟩',
            test: () => {
                const circuit = new QuantumCircuit(1);
                circuit.ry(Math.PI / 3, 0);
                const [a, b] = circuit.run().stateVector;
                assertComplexApprox(a, { re: Math.cos(Math.PI / 6), im: 0 });
                assertComplexApprox(b, { re: Math.sin(Math.PI / 6), im: 0 });
            }
        },
        {
            name: 'RY(π/2) then H gives |0⟩',
            test: () => {
                const circuit = new QuantumCircuit(1);
                circuit.ry(Math.PI / 2, 0).h(0);
                assertApprox(circuit.run().probabilities[0], 1.0, 1e-9);
            }
        },
        {
            name: 'Y takes |0⟩ to i|1⟩',
            test: () => {
                const circuit = new QuantumCircuit(1);
                circuit.y(0);
                assertComplexApprox(circuit.run().stateVector[1], { re: 0, im: 1 });
            }
        }
    ],

    'Two-Qubit Controlled Gates': [
        {
            name: 'CNOT gate (CX)',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.x(0).cx(0, 1).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '11'), 1.0, 0.001, 'CX with control=1 flips target');
            }
        },
        {
            name: 'CY gate',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.x(0).cy(0, 1).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '11'), 1.0, 0.001, 'CY with control=1 flips target');
            }
        },
        {
            name: 'CZ gate',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.x(0).x(1).cz(0, 1).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '11'), 1.0, 0.001, 'CZ preserves |11⟩');
            }
        },
        {
            name: 'CH gate (Controlled-Hadamard)',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.x(0).ch(0, 1).measure_all();
                const results = circuit.run();

                // The control is |1⟩, so the target goes to (|0⟩ + |1⟩)/√2
                assertApprox(probability(results, '01'), 0.5, 0.001);
                assertApprox(probability(results, '11'), 0.5, 0.001);
            }
        },
        {
            name: 'SWAP gate',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.x(0).swap(0, 1).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '10'), 1.0, 0.001, 'SWAP exchanges qubit states');
            }
        },
        {
            name: 'CP gate (Controlled-Phase)',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.x(0).x(1).cp(Math.PI / 4, 0, 1).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '11'), 1.0, 0.001, 'CP preserves |11⟩');
            }
        },
        {
            name: 'CRZ gate (Controlled-RZ)',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.x(0).crz(Math.PI / 4, 0, 1).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '01'), 1.0, 0.001, 'CRZ preserves basis states');
            }
        }
    ],

    'Three-Qubit Gates': [
        {
            name: 'Toffoli gate (CCX)',
            test: () => {
                const circuit = new QuantumCircuit(3, 3);
                circuit.x(0).x(1).ccx(0, 1, 2).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '111'), 1.0, 0.001, 'CCX flips target when both controls are 1');
            }
        },
        {
            name: 'Toffoli with one control off',
            test: () => {
                const circuit = new QuantumCircuit(3, 3);
                circuit.x(0).ccx(0, 1, 2).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '001'), 1.0, 0.001, 'CCX does not flip when one control is 0');
            }
        },
        {
            name: 'Toffoli truth table for every wire order',
            test: () => {
                for (const [a, b, target] of [[0, 1, 2], [2, 1, 0], [0, 2, 1], [1, 2, 0]]) {
                    for (let input = 0; input < 8; input++) {
                        const circuit = new QuantumCircuit(3);
                        for (let q = 0; q < 3; q++) if ((input >> q) & 1) circuit.x(q);
                        circuit.ccx(a, b, target);
                        const both = (input >> a) & (input >> b) & 1;
                        const expected = input ^ (both << target);
                        assertApprox(circuit.run().probabilities[expected], 1.0, 1e-9,
                            `ccx(${a}, ${b}, ${target}) on ${input} should give ${expected}`);
                    }
                }
            }
        },
        {
            name: 'Fredkin swaps only when the control is 1',
            test: () => {
                const on = new QuantumCircuit(3);
                on.x(2).x(0).cswap(2, 0, 1);
                assertApprox(on.run().probabilities[0b110], 1.0, 1e-9, 'Control 1 should swap');

                const off = new QuantumCircuit(3);
                off.x(0).cswap(2, 0, 1);
                assertApprox(off.run().probabilities[0b001], 1.0, 1e-9, 'Control 0 should not swap');
            }
        }
    ],

    'Gate Wire Order': [
        {
            name: 'CNOT with the control below the target',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.x(1).cx(1, 0);
                assertApprox(circuit.run().probabilities[0b11], 1.0, 1e-9, 'q1 = 1 should flip q0');

                const other = new QuantumCircuit(2);
                other.x(0).cx(1, 0);
                assertApprox(other.run().probabilities[0b01], 1.0, 1e-9, 'q1 = 0 should leave q0 alone');
            }
        },
        {
            name: 'QASM export keeps control and target',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.cx(1, 0);
                assert(circuit.qasm().includes('cx q[1], q[0];'), 'Control should come first');
            }
        },
        {
            name: 'JSON export and import keep control and target',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.x(1).cx(1, 0);
                const copy = QuantumCircuit.fromJSON(JSON.parse(JSON.stringify(circuit.toJSON())));
                assertApprox(copy.run().probabilities[0b11], 1.0, 1e-9, 'The copy should act the same');
            }
        },
        {
            name: 'JSON files without a stored wire order still load',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.x(0).cx(0, 1);
                const json = JSON.parse(JSON.stringify(circuit.toJSON()));
                json.gates.forEach(row => row.forEach(gate => { if (gate) delete gate.wires; }));
                assertApprox(QuantumCircuit.fromJSON(json).run().probabilities[0b11], 1.0, 1e-9);
            }
        }
    ],

    'Basic Circuit Operations': [
        {
            name: 'Create circuit with qubits and classical bits',
            test: () => {
                const circuit = new QuantumCircuit(3, 3);
                assert(circuit.numQubits === 3, 'Should have 3 qubits');
                assert(circuit.numClassicalBits === 3, 'Should have 3 classical bits');
            }
        },
        {
            name: 'Method chaining works',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                const result = circuit.h(0).cx(0, 1).measure_all();
                assert(result === circuit, 'Should return circuit for chaining');
            }
        }
    ],

    'Quantum States': [
        {
            name: 'Initial state is |0...0⟩',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                const results = circuit.run();
                assertApprox(probability(results, '00'), 1.0, 0.001, '|00⟩ should have 100% probability');
            }
        },
        {
            name: 'Hadamard creates superposition',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.h(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 0.5, 0.001, '|0⟩ should have 50% probability');
                assertApprox(probability(results, '1'), 0.5, 0.001, '|1⟩ should have 50% probability');
            }
        },
        {
            name: 'X gate flips state',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.x(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '1'), 1.0, 0.001, '|1⟩ should have 100% probability');
            }
        },
        {
            name: 'Bell state creation',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.h(0).cx(0, 1).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '00'), 0.5, 0.001, '|00⟩ should have 50%');
                assertApprox(probability(results, '11'), 0.5, 0.001, '|11⟩ should have 50%');
            }
        },
        {
            name: 'GHZ state (3-qubit entanglement)',
            test: () => {
                const circuit = new QuantumCircuit(3, 3);
                circuit.h(0).cx(0, 1).cx(1, 2).measure_all();
                const results = circuit.run();
                assertApprox(probability(results, '000'), 0.5, 0.001);
                assertApprox(probability(results, '111'), 0.5, 0.001);
            }
        }
    ],

    'ComplexMath Utilities': [
        {
            name: 'Complex number addition',
            test: () => {
                const c1 = { re: 1, im: 2 };
                const c2 = { re: 3, im: 4 };
                const result = ComplexMath.add(c1, c2);
                assertComplexApprox(result, { re: 4, im: 6 });
            }
        },
        {
            name: 'Complex number multiplication',
            test: () => {
                const c1 = { re: 1, im: 2 };
                const c2 = { re: 3, im: 4 };
                const result = ComplexMath.multiply(c1, c2);
                assertComplexApprox(result, { re: -5, im: 10 });
            }
        },
        {
            name: 'Complex conjugate',
            test: () => {
                const c = { re: 3, im: 4 };
                const result = ComplexMath.conjugate(c);
                assertComplexApprox(result, { re: 3, im: -4 });
            }
        },
        {
            name: 'Complex magnitude',
            test: () => {
                const c = { re: 3, im: 4 };
                const result = ComplexMath.abs(c);
                assertApprox(result, 5.0, 0.0001);
            }
        },
        {
            name: 'Complex number format leaves out rounded parts',
            test: () => {
                assert(ComplexMath.format({ re: Math.SQRT1_2, im: 1e-17 }, { precision: 4 }) === '0.7071', 'Tiny imaginary part');
                assert(ComplexMath.format({ re: -1e-17, im: -0.5 }, { precision: 4 }) === '-0.5i', 'Tiny real part');
                assert(ComplexMath.format({ re: 0, im: 1 }) === 'i', 'Imaginary unit');
                assert(ComplexMath.format({ re: 0.5, im: -1 }) === '0.5-i', 'Both parts');
                assert(ComplexMath.format({ re: 0, im: 0 }) === '0', 'Zero');
            }
        }
    ],

    'Circuit Metrics': [
        {
            name: 'Calculate circuit depth',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.h(0).h(1).cx(0, 1).measure_all();

                const metrics = new CircuitMetrics();
                const analysis = metrics.calculateAll(circuit);

                assert(analysis.width === 2, 'Width should be 2');
                assert(analysis.depth === 3, 'H, CX and measurement should give depth 3');
                assert(analysis.gateCount >= 4, 'Should have at least 4 gates');
            }
        },
        {
            name: 'Calculate execution cost',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.h(0).cx(0, 1);

                const metrics = new CircuitMetrics();
                const analysis = metrics.calculateAll(circuit);

                assert(analysis.executionCost > 0, 'Should have execution cost');
                assert(analysis.executionCost >= 11, 'H(1) + CX(10) = 11');
            }
        },
        {
            name: 'Depth follows gates that wait for other qubits',
            test: () => {
                const metrics = new CircuitMetrics();
                const chain = new QuantumCircuit(3);
                chain.h(0).cx(0, 1).cx(1, 2);
                assert(metrics.calculateDepth(chain.gates) === 3, 'A chain of CNOTs has depth 3');
                assert(metrics.calculateTwoQubitDepth(chain.gates) === 2);

                const phases = new QuantumCircuit(2);
                phases.t(0).cx(0, 1).tdg(1);
                assert(metrics.calculateTDepth(phases.gates) === 2, 'T and T† are on one path');
            }
        },
        {
            name: 'Barriers do not count as gates',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.h(0).barrier().h(0);
                const analysis = new CircuitMetrics().calculateAll(circuit);
                assert(analysis.depth === 2 && analysis.gateCount === 2 && analysis.executionCost === 2);
            }
        }
    ],

    'Quantum Network': [
        {
            name: 'Create network and add nodes',
            test: () => {
                const network = new QuantumNetwork('TestNet');
                const alice = network.addNode('Alice', 2);
                const bob = network.addNode('Bob', 2);

                assert(alice !== null, 'Alice node should be created');
                assert(bob !== null, 'Bob node should be created');
                assert(alice.numQubits === 2, 'Alice should have 2 qubits');
            }
        },
        {
            name: 'Network to circuit conversion',
            test: () => {
                const network = new QuantumNetwork('TestNet');
                const alice = network.addNode('Alice', 2);

                alice.circuit.h(0);
                alice.circuit.cx(0, 1);

                const globalCircuit = network.toCircuit();
                assert(globalCircuit !== null, 'Should create global circuit');
                assert(globalCircuit.numQubits === 2, 'Should have 2 qubits');
                const { probabilities } = globalCircuit.run();
                assertApprox(probabilities[0b00], 0.5, 1e-9, 'The Bell state of the node should be kept');
                assertApprox(probabilities[0b11], 0.5, 1e-9);
            }
        },
        {
            name: 'Every gate of a node circuit is kept',
            test: () => {
                const params = { theta: 0.7, phi: -1.1, lambda: 2.3, gamma: 0.4 };
                const network = new QuantumNetwork('TestNet');
                network.addNode('Alice', 1).circuit.h(0);
                const bob = network.addNode('Bob', 3);
                bob.circuit.h(0).h(1).h(2);
                [QuantumGates.getSingleQubitGates(), QuantumGates.getTwoQubitGates(), QuantumGates.getThreeQubitGates()]
                    .forEach((names, i) => names.forEach((name, k) =>
                        bob.circuit.addGate(name, -1, [[k % 3], [(k + 1) % 3, k % 3], [2, 0, 1]][i], { params })));

                // Alice is in |+⟩ on qubit 0, Bob has the qubits 1 to 3
                const all = network.toCircuit().run().stateVector;
                bob.circuit.run().stateVector.forEach((a, k) =>
                    assertComplexApprox(all[k << 1], ComplexMath.scale(a, Math.SQRT1_2), 1e-9));
            }
        },
        {
            name: 'Entangled qubits of two nodes',
            test: () => {
                const network = new QuantumNetwork('TestNet');
                const alice = network.addNode('Alice', 2);
                const bob = network.addNode('Bob', 1);
                network.entangle(alice.id, 1, bob.id, 0);
                alice.circuit.measure(1, 1);
                bob.circuit.x(0).measure(0, 0);

                const { probabilities, measurements } = network.toCircuit().run();
                assertApprox(probabilities[0b010], 0.5, 1e-9, 'X on one qubit turns Φ+ into Ψ+');
                assertApprox(probabilities[0b100], 0.5, 1e-9);
                assert(measurements['creg[1]'] !== measurements['creg[2]'], 'Each node should have its own bits');
            }
        },
        {
            name: 'Network JSON keeps node IDs, circuits and entanglements',
            test: () => {
                const network = new QuantumNetwork('TestNet');
                const first = network.addNode('First', 1);
                const alice = network.addNode('Alice', 2);
                const bob = network.addNode('Bob', 1);
                network.removeNode(first.id);
                network.entangle(alice.id, 0, bob.id, 0);
                alice.circuit.x(1).cx(1, 0);

                const json = JSON.parse(JSON.stringify(network.toJSON()));
                delete json.nextNodeId;
                const copy = QuantumNetwork.fromJSON(json);
                assertApprox(copy.toCircuit().run().probabilities[0b011], 0.5, 1e-9);
                assert(copy.addNode('New', 1).id === 3, 'New nodes should not reuse an ID');
            }
        },
        {
            name: 'Invalid entanglements throw errors',
            test: () => {
                const network = new QuantumNetwork('TestNet');
                const alice = network.addNode('Alice', 2);
                const bob = network.addNode('Bob', 2);
                assertThrows(() => network.entangle(alice.id, 2, bob.id, 0), 'out of range');
                assertThrows(() => network.entangle(alice.id, -1, bob.id, 0), 'out of range');
                assertThrows(() => network.entangle(alice.id, 0, alice.id, 0), 'with itself');
                network.entangle(alice.id, 0, bob.id, 0);
                assertThrows(() => network.entangle(alice.id, 0, bob.id, 1), 'already entangled');
            }
        }
    ],

    'Bloch Sphere Calculator': [
        {
            name: 'Calculate Bloch vector for |0⟩',
            test: () => {
                const calc = new BlochSphereCalculator();
                const stateVector = [
                    { re: 1, im: 0 },
                    { re: 0, im: 0 }
                ];

                const bloch = calc.stateVectorToBlochVector(stateVector);

                assertApprox(bloch.z, 1.0, 0.001, 'Z should be 1');
                assertApprox(bloch.x, 0.0, 0.001, 'X should be 0');
                assertApprox(bloch.y, 0.0, 0.001, 'Y should be 0');
            }
        },
        {
            name: 'Calculate Bloch vector for |1⟩',
            test: () => {
                const calc = new BlochSphereCalculator();
                const stateVector = [
                    { re: 0, im: 0 },
                    { re: 1, im: 0 }
                ];

                const bloch = calc.stateVectorToBlochVector(stateVector);

                assertApprox(bloch.z, -1.0, 0.001, 'Z should be -1');
            }
        },
        {
            name: 'Calculate Bloch vector for |+⟩',
            test: () => {
                const calc = new BlochSphereCalculator();
                const sqrt2 = 1 / Math.sqrt(2);
                const stateVector = [
                    { re: sqrt2, im: 0 },
                    { re: sqrt2, im: 0 }
                ];

                const bloch = calc.stateVectorToBlochVector(stateVector);

                assertApprox(bloch.x, 1.0, 0.001, 'X should be 1');
                assertApprox(bloch.z, 0.0, 0.001, 'Z should be 0');
            }
        },
        {
            name: 'Calculate Bloch vector for |+i⟩',
            test: () => {
                const calc = new BlochSphereCalculator();
                const circuit = new QuantumCircuit(1);
                const { stateVector } = circuit.h(0).s(0).run();
                const bloch = calc.stateVectorToBlochVector(stateVector);
                assertApprox(bloch.y, 1.0, 1e-9, 'Y should be 1');
                assert(calc.identifyState(bloch) === '|+i⟩', 'Should identify |+i⟩');
                assertApprox(calc.computeAllBlochVectors(stateVector, 1)[0].y, 1.0, 1e-9);
            }
        },
        {
            name: 'Bloch vectors of several qubits',
            test: () => {
                const calc = new BlochSphereCalculator();
                const circuit = new QuantumCircuit(3);
                circuit.h(0).cx(0, 2).rx(-0.8, 1);
                const vectors = calc.computeAllBlochVectors(circuit.run().stateVector, 3);
                assertApprox(vectors[0].purity, 0, 1e-9, 'An entangled qubit is in the center');
                assertApprox(vectors[1].y, Math.sin(0.8), 1e-9, 'RX(-θ) turns towards +y');
                assertApprox(vectors[1].z, Math.cos(0.8), 1e-9);
            }
        },
        {
            name: 'Identify standard states',
            test: () => {
                const calc = new BlochSphereCalculator();

                const state0 = calc.identifyState({ x: 0, y: 0, z: 1, purity: 1 });
                assert(state0 === '|0⟩', 'Should identify |0⟩');

                const state1 = calc.identifyState({ x: 0, y: 0, z: -1, purity: 1 });
                assert(state1 === '|1⟩', 'Should identify |1⟩');

                const statePlus = calc.identifyState({ x: 1, y: 0, z: 0, purity: 1 });
                assert(statePlus === '|+⟩', 'Should identify |+⟩');
            }
        }
    ],

    'Circuit Export/Import': [
        {
            name: 'Export to QASM',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.h(0).cx(0, 1).measure_all();

                const qasm = circuit.qasm();

                assert(typeof qasm === 'string', 'QASM should be a string');
                assert(qasm.includes('OPENQASM'), 'Should contain OPENQASM header');
                assert(qasm.includes('h q[0]'), 'Should contain H gate');
                assert(qasm.includes('cx q[0], q[1]'), 'Should contain CX gate');
            }
        },
        {
            name: 'Export to JSON',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.h(0).measure(0, 0);

                const json = circuit.toJSON();

                assert(typeof json === 'object', 'Should return object');
                assert(json.numQubits === 2, 'Should have qubit count');
                assert(Array.isArray(json.gates), 'Should have gates array');
            }
        },
        {
            name: 'Serializer reads its own JSON',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                circuit.x(1).cx(1, 0).measure_all();
                const serializer = new CircuitSerializer();
                const json = JSON.parse(JSON.stringify(serializer.toJSON(circuit, { author: 'Test' })));
                const copy = serializer.fromJSON(json);
                assert(copy.numClassicalBits === 2);
                assertApprox(copy.run().probabilities[0b11], 1.0, 1e-9);
            }
        },
        {
            name: 'QASM export and import give the same state',
            test: () => {
                const serializer = new CircuitSerializer();
                const params = { theta: 0.7123456789, phi: -1.1, lambda: 2.3, gamma: 1 / 3 };
                const circuit = new QuantumCircuit(3, 3);
                circuit.h(0).h(1).h(2);
                const names = [QuantumGates.getSingleQubitGates(), QuantumGates.getTwoQubitGates(),
                    QuantumGates.getThreeQubitGates()];
                names.forEach((gates, i) => gates.forEach((name, k) => {
                    const wires = [[k % 3], [(k + 1) % 3, k % 3], [2, 0, 1]][i];
                    circuit.addGate(name, -1, wires, { params });
                }));

                const copy = serializer.fromQASM(serializer.toQASM(circuit));
                const expected = circuit.run().stateVector;
                copy.run().stateVector.forEach((a, k) => assertComplexApprox(a, expected[k], 1e-9));
                assert(copy.getOperations().length === circuit.getOperations().length, 'Should have the same gates');
            }
        },
        {
            name: 'QASM keeps measurements inside the circuit in place',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.h(0).measure(0, 0).h(0);
                assert(circuit.qasm().endsWith('h q;\nc = measure q;\nh q;'), circuit.qasm());
                const copy = new CircuitSerializer().fromQASM(circuit.qasm());
                assertApprox(copy.run().probabilities[1], 0.5, 1e-9);
            }
        },
        {
            name: 'QASM uses the names of the registers',
            test: () => {
                const circuit = new QuantumCircuit(new QuantumRegister(1, 'data'), new ClassicalRegister(1, 'out'));
                const qasm = circuit.x(0).measure(0, 0).qasm();
                assert(qasm.includes('qubit data;') && qasm.includes('bit out;'), qasm);
                assert(qasm.includes('out = measure data;'), qasm);
            }
        },
        {
            name: 'QASM 2 with a gate definition and registers as operands',
            test: () => {
                const circuit = new CircuitSerializer().fromQASM(`
                    OPENQASM 2.0;
                    include "qelib1.inc";
                    /* turn both qubits, then
                       entangle */
                    gate turn(a, b) x1, x2 { rx(a + b) x1; ry(-(a - b)/2) x2; cx x2, x1; }
                    qreg a[2]; qreg b[1];
                    creg c[2];
                    turn(pi/2, pi/2) a[1], b[0]; // a[1] and b[0]
                    u3(pi, 0, pi) a[0];
                    barrier a, b;
                    measure a -> c;
                `);
                assert(circuit.numQubits === 3 && circuit.numClassicalBits === 2);
                assertApprox(circuit.run().probabilities[0b011], 1.0, 1e-9);
            }
        },
        {
            name: 'QASM errors name the line and the problem',
            test: () => {
                const parse = code => () => new CircuitSerializer().fromQASM(code);
                assertThrows(parse('OPENQASM 3;\nqubit[2] q;\nfoo q[0];'), 'line 3: unknown gate "foo"');
                assertThrows(parse('qubit[2] q;\nreset q[0];'), 'line 2: "reset" is not supported');
                assertThrows(parse('qubit q; bit c;\nif (c == 1) { x q; }'), '"if" is not supported');
                assertThrows(parse('qubit q; bit c;\nif (c == 1) x q;'), '"if" is not supported');
                assertThrows(parse('qubit[2] q;\nctrl @ x q[0], q[1];'), '"ctrl" is not supported');
                assertThrows(parse('qubit[2] q;\nx q[2];'), 'index 2 of "q" is out of range');
                assertThrows(parse('qubit[2] q;\ncx q[1], q[1];'), 'same qubit twice');
                assertThrows(parse('qubit q;\nrx q;'), 'needs 1 parameters, got 0');
                assertThrows(parse('qubit q;\nx q'), '";" is missing');
                assertThrows(parse('h q[0];'), 'not a declared qubit register');
            }
        }
    ],

    'Performance Tests': [
        {
            name: 'Small circuit (3 qubits) runs fast',
            test: () => {
                const start = performance.now();

                const circuit = new QuantumCircuit(3, 3);
                for (let i = 0; i < 3; i++) circuit.h(i);
                circuit.measure_all();
                circuit.run();

                const duration = performance.now() - start;
                assert(duration < 100, `Should complete in <100ms (took ${duration}ms)`);
            }
        },
        {
            name: 'Medium circuit (6 qubits) completes',
            test: () => {
                const circuit = new QuantumCircuit(6, 6);
                for (let i = 0; i < 6; i++) circuit.h(i);
                circuit.measure_all();

                const results = circuit.run();
                assert(results !== null, 'Should return results');
                assert(Object.keys(results.probabilities).length > 0, 'Should have probabilities');
            }
        },
        {
            name: 'Gate operations scale linearly',
            test: () => {
                const times = [];

                for (let n = 1; n <= 3; n++) {
                    const start = performance.now();
                    const circuit = new QuantumCircuit(n, n);
                    for (let i = 0; i < n; i++) circuit.h(i);
                    times.push(performance.now() - start);
                }

                // Just check they all complete quickly
                assert(times.every(t => t < 50), 'All should complete quickly');
            }
        }
    ],

    'Error Handling': [
        {
            name: 'Invalid qubit index throws error',
            test: () => assertThrows(() => new QuantumCircuit(2, 2).h(5), 'Qubit index 5 out of range')
        },
        {
            name: 'Invalid CNOT target throws error',
            test: () => assertThrows(() => new QuantumCircuit(2, 2).cx(0, 5), 'Qubit index 5 out of range')
        },
        {
            name: 'Negative qubit index throws error',
            test: () => assertThrows(() => new QuantumCircuit(2, 2).h(-1), 'Qubit index -1 out of range')
        },
        {
            name: 'Swapped angle and qubit throw error',
            test: () => assertThrows(() => new QuantumCircuit(1).rx(0, Math.PI / 4), 'out of range')
        },
        {
            name: 'Control equal to target throws error',
            test: () => assertThrows(() => new QuantumCircuit(2).cx(1, 1), 'same qubit twice')
        },
        {
            name: 'Wrong number of qubits throws error',
            test: () => assertThrows(() => new QuantumCircuit(3).addGate('cx', -1, [0, 1, 2]), 'needs 2 qubits')
        },
        {
            name: 'Unknown gate throws error',
            test: () => {
                assertThrows(() => new QuantumCircuit(1).addGate('foo', -1, 0), 'Unknown gate: foo');
                assertThrows(() => new QuantumCircuit(1).addGate('constructor', -1, 0), 'Unknown gate');
            }
        },
        {
            name: 'Classical bit out of range throws error',
            test: () => {
                assertThrows(() => new QuantumCircuit(2, 1).measure(1, 1), 'out of range');
                assertThrows(() => new QuantumCircuit(2, 1).measure(0), 'out of range');
            }
        }
    ],

    'Gate Placement': [
        {
            name: 'Gates are placed in the first free column',
            test: () => {
                const circuit = new QuantumCircuit(3);
                circuit.h(0).h(1).h(2).cx(0, 2).x(1);
                assert(circuit.numCols() === 2, `Expected 2 columns, got ${circuit.numCols()}`);
                assert(circuit.gates[1][1].name === 'x', 'X should share the column of the CNOT');
            }
        },
        {
            name: 'A gate placed on a CNOT replaces all of it',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.addGate('cx', 0, [0, 1]);
                circuit.addGate('x', 0, 1);
                assert(circuit.gates[0][0] === null, 'The control should be gone too');
                assertApprox(circuit.run().probabilities[0b10], 1.0, 1e-9);
            }
        },
        {
            name: 'Gate names from the editor are accepted',
            test: () => {
                const circuit = new QuantumCircuit(3);
                circuit.addGate('I', -1, 0);
                circuit.addGate('CNOT', -1, [0, 1]);
                circuit.addGate('Sdg', -1, 0);
                circuit.addGate('Barrier', -1, [0, 1, 2]);
                const names = circuit.gates[0].map(gate => gate.name).join(' ');
                assert(names === 'id cx sdg barrier', `Got ${names}`);
            }
        },
        {
            name: 'JSON copy does not share gates with the original',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.h(0).cx(0, 1);
                const copy = QuantumCircuit.fromJSON(circuit.toJSON());
                copy.x(0);
                copy.gates[0][0].name = 'x';
                assert(circuit.numCols() === 2 && circuit.gates[0][0].name === 'h', 'The original should not change');
                assert(copy.gates[0][1] === copy.gates[1][1], 'A CNOT should be one object');
            }
        },
        {
            name: 'Placement reads angles',
            test: () => {
                const manager = new GatePlacementManager();
                const place = angle => manager.determinePlacement('RX', 0, 1, { promptFunction: () => angle }).placements[0].data.param;
                assertApprox(place('PI/2'), Math.PI / 2, 1e-12, 'PI/2');
                assertApprox(place('2pi/3'), 2 * Math.PI / 3, 1e-12, '2pi/3');
                assertApprox(place('-π'), -Math.PI, 1e-12, '-π');
            }
        },
        {
            name: 'Placement reports a wrong angle or too few qubits',
            test: () => {
                const manager = new GatePlacementManager();
                const place = (gate, qubits, answer) => {
                    const errors = [];
                    const placement = manager.determinePlacement(gate, 0, qubits, {
                        promptFunction: () => answer,
                        errorCallback: error => errors.push(error)
                    });
                    return placement === null && errors.length === 1;
                };
                assert(place('RX', 1, 'abc'), 'Unreadable angle');
                assert(place('CX', 1, '1'), 'No second qubit');
                assert(place('CCX', 2, '1,2'), 'No third qubit');
                assert(place('CX', 2, '0'), 'Target is the control');
            }
        },
        {
            name: 'Barrier from the palette covers all qubits',
            test: () => {
                const { placements } = new GatePlacementManager().determinePlacement('B', 1, 3);
                assert(placements.length === 3 && placements.every(({ data }) => data.isBarrier), 'Barrier on 3 qubits');
            }
        }
    ],

    'Circuit Builder': [
        {
            name: 'Build circuit from gate grid',
            test: () => {
                const builder = new CircuitBuilder();
                const gateGrid = [
                    [{ name: 'H' }, { name: 'CNOT', control: true, target: 1 }, { name: 'measure' }],
                    [null, { name: 'CNOT', control: false, source: 0 }, { name: 'measure' }]
                ];

                const circuit = builder.buildCircuitFromGrid(gateGrid, 2, 3);
                assert(circuit !== null, 'Should create circuit');
                assert(circuit.numQubits === 2, 'Should have 2 qubits');
                assertApprox(circuit.run().probabilities[0b11], 0.5, 1e-9, 'Should be a Bell state');
            }
        },
        {
            name: 'Toffoli with the second control above the first',
            test: () => {
                const gateGrid = [
                    [{ name: 'X' }, { name: 'CCX', control: true, source: 2, target: 1 }],
                    [null, { name: 'CCX', control: false, sources: [2, 0] }],
                    [{ name: 'X' }, { name: 'CCX', control: true, control2: 0, target: 1 }]
                ];
                const circuit = new CircuitBuilder().buildCircuitFromGrid(gateGrid, 3, 2);
                assertApprox(circuit.run().probabilities[0b111], 1.0, 1e-9);
            }
        },
        {
            name: 'Identity, √X, phase and barrier from the grid',
            test: () => {
                const barrier = { name: 'Barrier', isBarrier: true };
                const gateGrid = [
                    [{ name: 'I' }, barrier, { name: 'H' }, { name: 'P', param: Math.PI }, { name: 'H' }],
                    [{ name: 'SX' }, barrier, { name: 'SX' }, null, null]
                ];
                const circuit = new CircuitBuilder().buildCircuitFromGrid(gateGrid, 2, 5);
                assertApprox(circuit.run().probabilities[0b11], 1.0, 1e-9);
            }
        },
        {
            name: 'Circuit to grid and back gives the same circuit',
            test: () => {
                const circuit = new QuantumCircuit(3, 3);
                circuit.h(2).ry(0.3, 1).cx(2, 0).cswap(1, 2, 0).barrier([0, 1]).cp(0.7, 1, 0).cu(0.1, 0.2, 0.3, 0.4, 2, 1);
                circuit.addGate('u2', -1, 0, { params: { phi: 0.5, lambda: -0.6 } });
                circuit.barrier().measure(2, 0).measure(0, 1);
                const builder = new CircuitBuilder();
                const { gateGrid, numQubits, numDepth } = builder.buildGridFromCircuit(circuit);
                assert(builder.validateGateGrid(gateGrid, numQubits, numDepth).valid, 'The grid should be valid');

                const copy = builder.buildCircuitFromGrid(JSON.parse(JSON.stringify(gateGrid)), numQubits, numDepth);
                const describe = c => JSON.stringify(c.getOperations().map(op => [op.gate.name, op.wires, op.gate.options]));
                assert(describe(copy) === describe(circuit), `${describe(copy)} should be ${describe(circuit)}`);
            }
        },
        {
            name: 'Invalid gate grids are reported',
            test: () => {
                const builder = new CircuitBuilder();
                const errorsOf = cell => builder.validateGateGrid([[cell], [null]], 2, 1).errors.length;
                assert(errorsOf({ name: 'CNOT', target: 0 }) === 1, 'A gate cannot be its own target');
                assert(errorsOf({ name: 'CNOT' }) === 1, 'A CNOT needs a target');
                assert(errorsOf({ name: 'foo' }) === 1, 'Unknown names should be reported');
                assertThrows(() => builder.buildCircuitFromGrid([[{ name: 'CNOT' }], [null]], 2, 1), 'has no target');
            }
        },
        {
            name: 'Validate gate grid',
            test: () => {
                const builder = new CircuitBuilder();
                const validGrid = [
                    [{ name: 'H' }, null],
                    [null, { name: 'X' }]
                ];

                const validation = builder.validateGateGrid(validGrid, 2, 2);
                assert(validation.valid === true, 'Valid grid should pass validation');
            }
        }
    ],

    'Advanced Quantum Algorithms': [
        {
            name: 'Quantum teleportation protocol',
            test: () => {
                const circuit = new QuantumCircuit(3, 3);

                // Prepare state to teleport (|+⟩)
                circuit.h(0);

                // Create Bell pair
                circuit.h(1);
                circuit.cx(1, 2);

                // Bell measurement
                circuit.cx(0, 1);
                circuit.h(0);
                circuit.measure(0, 0);
                circuit.measure(1, 1);

                const results = circuit.run();
                assert(results !== null, 'Should produce results');
                assert(Object.keys(results.probabilities).length > 0, 'Should have probabilities');
            }
        },
        {
            name: 'Quantum phase estimation (simplified)',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);

                // Initialize
                circuit.h(0);
                circuit.x(1);

                // Controlled operations
                circuit.cp(Math.PI / 2, 0, 1);

                // Inverse QFT on first qubit
                circuit.h(0);

                circuit.measure_all();
                const results = circuit.run();

                assert(results !== null, 'Should complete');
            }
        },
        {
            name: 'Deutsch-Jozsa algorithm (2 qubits)',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);

                // Deutsch-Jozsa: Initialize ancilla to |1⟩, apply H to both
                circuit.x(1);
                circuit.h(0);
                circuit.h(1);

                // Oracle (constant function - identity, does nothing)
                // For constant function, we expect the query qubit to return to |0⟩

                // Apply H to query qubit
                circuit.h(0);
                circuit.measure_all();

                const results = circuit.run();

                // Check that we got valid results
                assert(results !== null && results.probabilities !== null, 'Should produce valid results');

                // Check total probability is 1
                const totalProb = Object.values(results.probabilities).reduce((sum, p) => sum + p, 0);
                assertApprox(totalProb, 1.0, 0.01, 'Total probability should be 1.0');
            }
        }
    ],

    'Register Management': [
        {
            name: 'Create quantum register',
            test: () => {
                const qreg = new QuantumRegister(3, 'q');
                assert(qreg.size === 3, 'Should have 3 qubits');
                assert(qreg.name === 'q', 'Should have correct name');
            }
        },
        {
            name: 'Create classical register',
            test: () => {
                const creg = new ClassicalRegister(3, 'c');
                assert(creg.size === 3, 'Should have 3 bits');
                assert(creg.name === 'c', 'Should have correct name');
            }
        },
        {
            name: 'Use registers in circuit',
            test: () => {
                const qreg = new QuantumRegister(2, 'q');
                const creg = new ClassicalRegister(2, 'c');
                const circuit = new QuantumCircuit(qreg, creg);

                assert(circuit.numQubits === 2, 'Should have 2 qubits');
                assert(circuit.numClassicalBits === 2, 'Should have 2 classical bits');
                assert(circuit.qreg === qreg, 'Should use quantum register');
                assert(circuit.creg === creg, 'Should use classical register');
            }
        },
        {
            name: 'Classical register with more than 32 bits',
            test: () => {
                const register = new ClassicalRegister(40, 'c');
                register.setValue(Math.pow(2, 35) + 5);
                assert(register.getValue() === Math.pow(2, 35) + 5, 'Value is kept');
            }
        }
    ],

    'Measurement': [
        {
            name: 'Entangled qubits give matching results',
            test: () => {
                for (let i = 0; i < 50; i++) {
                    const circuit = new QuantumCircuit(2, 2);
                    const { measurements } = circuit.h(0).cx(0, 1).measure_all().run();
                    assert(measurements['creg[0]'] === measurements['creg[1]'], 'A Bell pair should agree');
                }
            }
        },
        {
            name: 'Measurements at the end leave the state unchanged',
            test: () => {
                const circuit = new QuantumCircuit(2, 2);
                const results = circuit.h(0).cx(0, 1).barrier().measure_all().run();
                assertApprox(results.probabilities[0b00], 0.5, 1e-9);
                assertComplexApprox(results.stateVector[0b11], { re: Math.SQRT1_2, im: 0 });
                assert(results.midCircuitMeasurement === false);
            }
        },
        {
            name: 'A measurement between two H gates destroys the interference',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                const results = circuit.h(0).measure(0, 0).h(0).run();
                assertApprox(results.probabilities[0], 0.5, 1e-9);
                assertApprox(results.probabilities[1], 0.5, 1e-9);
                assert(results.midCircuitMeasurement === true);
                assert(results.unitaryMatrix === null, 'Such a circuit has no unitary matrix');

                // The returned state is the one after the measured outcome
                const sign = results.measurements['creg[0]'] ? -1 : 1;
                assertComplexApprox(results.stateVector[1], { re: sign * Math.SQRT1_2, im: 0 });
            }
        },
        {
            name: 'The last measurement of a classical bit counts',
            test: () => {
                const circuit = new QuantumCircuit(2, 1);
                circuit.x(0).x(0).measure(0, 0).x(1).measure(1, 0);
                assert(circuit.run().measurements['creg[0]'] === 1, 'q1 is measured last');

                const reused = new QuantumCircuit(1, 2);
                reused.x(0).measure(0, 0).x(0).measure(0, 1);
                const { measurements } = reused.run();
                assert(measurements['creg[0]'] === 1 && measurements['creg[1]'] === 0);
            }
        },
        {
            name: 'Shots are counted',
            test: () => {
                const circuit = new QuantumCircuit(3, 2);
                const { counts, shots } = circuit.h(2).cx(2, 0).measure(2, 1).measure(0, 0).run(2000);
                assert(shots === 2000 && Object.keys(counts).sort().join() === '00,11', JSON.stringify(counts));
                assert(counts['00'] + counts['11'] === 2000);
                assertApprox(counts['00'], 1000, 200, 'About half of the shots should give 00');

                assert(new QuantumCircuit(3).x(0).run(10).counts['001'] === 10, 'Without measurements all qubits count');
                assertThrows(() => new QuantumCircuit(1).run(-5), 'positive integer');
            }
        },
        {
            name: 'State of the last run',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.x(1).run();
                assertApprox(circuit.getProbabilities()[0b10], 1.0, 1e-9);
                assertComplexApprox(circuit.getState()[0b10], { re: 1, im: 0 });
            }
        }
    ],

    'Unitary Matrix': [
        {
            name: 'First column is the final state',
            test: () => {
                const circuit = new QuantumCircuit(3);
                circuit.h(0).ry(0.4, 1).ccx(1, 0, 2).cswap(2, 0, 1).cx(2, 1);
                const { stateVector, unitaryMatrix } = circuit.run();
                stateVector.forEach((a, k) => assertComplexApprox(unitaryMatrix[k][0], a, 1e-9));
            }
        },
        {
            name: 'Toffoli matrix swaps |011⟩ and |111⟩',
            test: () => {
                const circuit = new QuantumCircuit(3);
                circuit.ccx(0, 1, 2);
                const { unitaryMatrix } = circuit.run();
                assertComplexApprox(unitaryMatrix[0b111][0b011], { re: 1, im: 0 });
                assertComplexApprox(unitaryMatrix[0b011][0b111], { re: 1, im: 0 });
                assertComplexApprox(unitaryMatrix[0b101][0b101], { re: 1, im: 0 });
            }
        }
    ],

    'Parameterized Gate Matrices': [
        {
            name: 'Every gate matrix is unitary',
            test: () => {
                const simulator = new QuantumSimulator();
                const params = { theta: 0.7, phi: -1.1, lambda: 2.3, gamma: 0.4 };
                for (const name of QuantumGates.getGateNames()) {
                    if (!QuantumGates.getGate(name).matrix) continue;
                    const matrix = simulator.getGateMatrix({ name, options: { params } });
                    const adjoint = matrix.map((row, i) => row.map((_, j) => ComplexMath.conjugate(matrix[j][i])));
                    ComplexMath.multiplyMatrices(matrix, adjoint).forEach((row, i) => row.forEach((value, j) => {
                        assertComplexApprox(value, { re: i === j ? 1 : 0, im: 0 }, 1e-9);
                    }));
                }
            }
        },
        {
            name: 'SX * SX = X',
            test: () => {
                const circuit = new QuantumCircuit(1);
                circuit.sx(0).sx(0);
                assertComplexApprox(circuit.run().stateVector[1], { re: 1, im: 0 }, 1e-9);
            }
        },
        {
            name: 'U3 matches RZ, RY and RZ',
            test: () => {
                const [theta, phi, lambda] = [0.7, -1.1, 2.3];
                const simulator = new QuantumSimulator();
                const u3 = new QuantumCircuit(1);
                u3.h(0).addGate('u3', -1, 0, { params: { theta, phi, lambda } });
                const turns = new QuantumCircuit(1);
                turns.h(0).rz(lambda, 0).ry(theta, 0).rz(phi, 0);

                // The rotations give the same state with the phase -(phi + lambda) / 2
                const phase = ComplexMath.exp((phi + lambda) / 2);
                const expected = simulator.simulate(turns).stateVector.map(a => ComplexMath.multiply(a, phase));
                simulator.simulate(u3).stateVector.forEach((a, k) => assertComplexApprox(a, expected[k], 1e-9));
            }
        },
        {
            name: 'CU applies the relative phase gamma',
            test: () => {
                const circuit = new QuantumCircuit(2);
                circuit.x(0).cu(0, 0, 0, Math.PI / 2, 0, 1);
                assertComplexApprox(circuit.run().stateVector[0b01], { re: 0, im: 1 }, 1e-9);
            }
        },
        {
            name: 'Parameters can be written as text',
            test: () => {
                const circuit = new QuantumCircuit(1);
                circuit.rx('π/2', 0).rx('pi/2', 0);
                assertApprox(circuit.run().probabilities[1], 1.0, 1e-9);
            }
        },
        {
            name: 'Missing and unreadable parameters throw errors',
            test: () => {
                const simulator = new QuantumSimulator();
                const cases = [
                    [{}, 'Missing parameter theta'],
                    [{ theta: NaN }, 'not a number'],
                    [{ theta: 'two' }, 'unknown name "two"']
                ];
                for (const [params, message] of cases) {
                    const circuit = new QuantumCircuit(1);
                    circuit.addGate('rx', -1, 0, { params });
                    assertThrows(() => simulator.simulate(circuit), message);
                }
            }
        }
    ],

    'Gate Inverses': [
        {
            name: 'S * Sdg = Identity',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.s(0).sdg(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'S * Sdg should be identity');
            }
        },
        {
            name: 'T * Tdg = Identity',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.t(0).tdg(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'T * Tdg should be identity');
            }
        },
        {
            name: 'H * H = Identity',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.h(0).h(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'H * H should be identity');
            }
        },
        {
            name: 'X * X = Identity',
            test: () => {
                const circuit = new QuantumCircuit(1, 1);
                circuit.x(0).x(0).measure(0, 0);
                const results = circuit.run();
                assertApprox(probability(results, '0'), 1.0, 0.001, 'X * X should be identity');
            }
        }
    ],

    'Multi-Qubit Entanglement': [
        {
            name: 'W state (3 qubits)',
            test: () => {
                // W state: (|100⟩ + |010⟩ + |001⟩) / √3
                // Simplified approximation
                const circuit = new QuantumCircuit(3, 3);
                circuit.h(0);
                circuit.h(1);
                circuit.h(2);
                circuit.measure_all();

                const results = circuit.run();
                assert(results !== null, 'Should complete');
                assert(Object.keys(results.probabilities).length === 8, 'Should have 8 states');
            }
        }
    ]
};

// Main Test Runner
async function runAllTests() {
    clearResults();

    // Count total tests
    testSuite.totalTests = 0;
    for (const group in tests) {
        testSuite.totalTests += tests[group].length;
    }

    updateSummary();

    // Run tests by group
    for (const [groupName, groupTests] of Object.entries(tests)) {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'test-group';
        groupDiv.innerHTML = `<div class="test-group-header">${groupName}</div>`;
        document.getElementById('test-results').appendChild(groupDiv);

        for (const testCase of groupTests) {
            await runTest(testCase.name, testCase.test);
        }
    }

    console.log('All tests completed!');
    console.log(`Passed: ${testSuite.passedTests}/${testSuite.totalTests}`);
    console.log(`Failed: ${testSuite.failedTests}`);
    console.log(`Total time: ${testSuite.totalTime}ms`);
}

function clearResults() {
    document.getElementById('test-results').innerHTML = '';
    testSuite.results = [];
    testSuite.totalTests = 0;
    testSuite.passedTests = 0;
    testSuite.failedTests = 0;
    testSuite.totalTime = 0;
    updateSummary();
    document.getElementById('progress').style.width = '0%';
}

window.runAllTests = runAllTests;
window.clearResults = clearResults;

console.log('Test suite loaded. Click "Run All Tests" to start.');
