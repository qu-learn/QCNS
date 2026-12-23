# QCNS - Quantum Circuit and Network Simulator

A modular quantum computing simulator with visual circuit editing, network simulation, and interactive programming.

## Project Structure

```
QCNS/
├── lib/                   # Core quantum library
│   ├── quantum/          # Quantum primitives  
│   ├── transpiler/       # QASM transpilation
│   ├── utils/            # Pure utilities
│   └── index.js
├── app/                  # Application layer
│   ├── components/       # UI components
│   ├── utils/            # UI utilities
│   ├── styles/
│   └── index.html
├── tests/                # Test suite for the browser
└── README.md
```

## Running the Application

The browser loads ES6 modules only from a web server, so start one in this folder:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/app/index.html`.

The tests are in `http://localhost:8000/tests/test-suite.html`.

## Architecture

- `/lib` - Standalone quantum computing library
- `/app` - Web application interface

All modules use ES6 imports/exports.
