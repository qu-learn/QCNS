# QCNS Test Suite

Comprehensive automated testing for the QCNS library.

## Running Tests

Start a web server in the project folder (`python -m http.server 8000`), open
`http://localhost:8000/tests/test-suite.html` and click "Run All Tests".

## Test Coverage

### Single-Qubit Pauli Gates (4 tests)
- H gate (Hadamard)
- X gate (NOT)
- Y gate
- Z gate

### Single-Qubit Phase Gates (4 tests)
- S gate
- S dagger gate
- T gate
- T dagger gate

### Single-Qubit Rotation Gates (5 tests)
- RX gate (π rotation)
- RX gate (π/2 rotation)
- RY gate (π rotation)
- RY gate (π/2 rotation)
- RZ gate

### Rotation Direction (3 tests)
- RY turns |0⟩ towards |+⟩
- RY(π/2) then H gives |0⟩
- Y takes |0⟩ to i|1⟩

### Two-Qubit Controlled Gates (7 tests)
- CNOT gate (CX)
- CY gate
- CZ gate
- CH gate (Controlled-Hadamard)
- SWAP gate
- CP gate (Controlled-Phase)
- CRZ gate (Controlled-RZ)

### Three-Qubit Gates (4 tests)
- Toffoli gate (CCX)
- Toffoli with one control off
- Toffoli truth table for every wire order
- Fredkin swaps only when the control is 1

### Gate Wire Order (4 tests)
- CNOT with the control below the target
- QASM export keeps control and target
- JSON export and import keep control and target
- JSON files without a stored wire order still load

### Basic Circuit Operations (2 tests)
- Create circuit with qubits and classical bits
- Method chaining works

### Quantum States (5 tests)
- Initial state is |0...0⟩
- Hadamard creates superposition
- X gate flips state
- Bell state creation
- GHZ state (3-qubit entanglement)

### ComplexMath Utilities (5 tests)
- Complex number addition
- Complex number multiplication
- Complex conjugate
- Complex magnitude
- Complex number format leaves out rounded parts

### Circuit Metrics (4 tests)
- Calculate circuit depth
- Calculate execution cost
- Depth follows gates that wait for other qubits
- Barriers do not count as gates

### Quantum Network (6 tests)
- Create network and add nodes
- Network to circuit conversion
- Every gate of a node circuit is kept
- Entangled qubits of two nodes
- Network JSON keeps node IDs, circuits and entanglements
- Invalid entanglements throw errors

### Bloch Sphere Calculator (6 tests)
- Calculate Bloch vector for |0⟩
- Calculate Bloch vector for |1⟩
- Calculate Bloch vector for |+⟩
- Calculate Bloch vector for |+i⟩
- Bloch vectors of several qubits
- Identify standard states

### Circuit Export/Import (8 tests)
- Export to QASM
- Export to JSON
- Serializer reads its own JSON
- QASM export and import give the same state
- QASM keeps measurements inside the circuit in place
- QASM uses the names of the registers
- QASM 2 with a gate definition and registers as operands
- QASM errors name the line and the problem

### Performance Tests (3 tests)
- Small circuit (3 qubits) runs fast
- Medium circuit (6 qubits) completes
- Gate operations scale linearly

### Error Handling (8 tests)
- Invalid qubit index throws error
- Invalid CNOT target throws error
- Negative qubit index throws error
- Swapped angle and qubit throw error
- Control equal to target throws error
- Wrong number of qubits throws error
- Unknown gate throws error
- Classical bit out of range throws error

### Gate Placement (7 tests)
- Gates are placed in the first free column
- A gate placed on a CNOT replaces all of it
- Gate names from the editor are accepted
- JSON copy does not share gates with the original
- Placement reads angles
- Placement reports a wrong angle or too few qubits
- Barrier from the palette covers all qubits

### Circuit Builder (6 tests)
- Build circuit from gate grid
- Toffoli with the second control above the first
- Identity, √X, phase and barrier from the grid
- Circuit to grid and back gives the same circuit
- Invalid gate grids are reported
- Validate gate grid

### Advanced Quantum Algorithms (3 tests)
- Quantum teleportation protocol
- Quantum phase estimation (simplified)
- Deutsch-Jozsa algorithm (2 qubits)

### Register Management (4 tests)
- Create quantum register
- Create classical register
- Use registers in circuit
- Classical register with more than 32 bits

### Measurement (6 tests)
- Entangled qubits give matching results
- Measurements at the end leave the state unchanged
- A measurement between two H gates destroys the interference
- The last measurement of a classical bit counts
- Shots are counted
- State of the last run

### Unitary Matrix (2 tests)
- First column is the final state
- Toffoli matrix swaps |011⟩ and |111⟩

### Parameterized Gate Matrices (6 tests)
- Every gate matrix is unitary
- SX * SX = X
- U3 matches RZ, RY and RZ
- CU applies the relative phase gamma
- Parameters can be written as text
- Missing and unreadable parameters throw errors

### Gate Inverses (4 tests)
- S * Sdg = Identity
- T * Tdg = Identity
- H * H = Identity
- X * X = Identity

### Multi-Qubit Entanglement (1 test)
- W state (3 qubits)

## Total Tests: 117

All tests include:
- Proper assertions with tolerance checking
- Error messages for failed tests
- Performance timing
- Visual feedback in the test runner

## Test Framework

The test suite uses a custom lightweight testing framework with:
- `assert(condition, message)` - Basic assertion
- `assertApprox(actual, expected, tolerance, message)` - Floating point comparison
- `assertComplexApprox(c1, c2, tolerance)` - Complex number comparison
- `assertThrows(action, text)` - The action fails with a message that contains the text
- `probability(results, state)` - Probability of a state given as text, for example `'10'`

## Test Results Display

The test runner provides:
- Real-time progress bar
- Summary cards (Total, Passed, Failed, Time)
- Grouped test results by category
- Detailed error messages for failed tests
- Color-coded pass/fail indicators

## Known Issues

All tests are designed to pass with the current QCNS implementation. If tests fail:
1. Check that all library files are correctly loaded
2. Verify the browser supports ES6 modules
3. Check the browser console for import errors
4. Ensure no conflicting global variables

## Adding New Tests

To add a new test:

```javascript
'Your Test Group': [
    {
        name: 'Test description',
        test: () => {
            const circuit = new QuantumCircuit(2, 2);
            // Your test code here
            assert(condition, 'Error message');
        }
    }
]
```

Add the test group to the `tests` object in `tests.js`.
