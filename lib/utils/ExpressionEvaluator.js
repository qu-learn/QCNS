/**
 * ExpressionEvaluator - Evaluates the small formulas used for gate matrices and angles
 * Examples: "e^(i*lambda)*sin(theta/2)", "3*π/4", "-pi/2", "2pi"
 */

const CONSTANTS = {
    pi: { re: Math.PI, im: 0 },
    tau: { re: 2 * Math.PI, im: 0 },
    e: { re: Math.E, im: 0 },
    euler: { re: Math.E, im: 0 },
    i: { re: 0, im: 1 }
};

const FUNCTIONS = {
    sqrt: Math.sqrt,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    arcsin: Math.asin,
    arccos: Math.acos,
    arctan: Math.atan,
    exp: Math.exp,
    ln: Math.log,
    log: Math.log,
    abs: Math.abs
};

const TOKEN = /\s*(\*\*|[-+*/^()]|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*)/y;

export class ExpressionEvaluator {
    /**
     * Evaluate an expression to a complex number
     * @param {string} expression - Expression to evaluate
     * @param {Object} variables - Values of the names used in the expression
     * @returns {Object} Complex number {re, im}
     * @throws {Error} If the expression cannot be read
     */
    static evaluate(expression, variables = {}) {
        const evaluator = new ExpressionEvaluator(expression, variables);
        const value = evaluator.sum();
        if (evaluator.token !== undefined) {
            evaluator.fail(`unexpected "${evaluator.token}"`);
        }
        if (!Number.isFinite(value.re) || !Number.isFinite(value.im)) {
            evaluator.fail('the result is not a finite number');
        }
        return value;
    }

    /**
     * Evaluate an expression to a real number, for example an angle
     * @param {string} expression - Expression to evaluate
     * @param {Object} variables - Values of the names used in the expression
     * @returns {number} Value of the expression
     * @throws {Error} If the expression cannot be read or is not real
     */
    static evaluateReal(expression, variables = {}) {
        const value = this.evaluate(expression, variables);
        if (Math.abs(value.im) > 1e-12) {
            throw new Error(`Cannot evaluate "${expression}": the result is not a real number`);
        }
        return value.re;
    }

    /** @private */
    constructor(expression, variables) {
        this.expression = String(expression);
        this.variables = variables;
        this.tokens = this.tokenize(
            this.expression.replace(/π/g, ' pi ').replace(/τ/g, ' tau ').replace(/ℇ/g, ' euler ').replace(/\bMath\./g, '')
        );
        this.position = 0;
    }

    /** @private */
    tokenize(text) {
        const tokens = [];
        const end = text.trimEnd().length;
        TOKEN.lastIndex = 0;
        while (TOKEN.lastIndex < end) {
            const start = TOKEN.lastIndex;
            const match = TOKEN.exec(text);
            if (!match) this.fail(`unexpected "${text.slice(start).trim()[0]}"`);
            tokens.push(match[1]);
        }
        if (tokens.length === 0) this.fail('it is empty');
        return tokens;
    }

    /** @private */
    fail(reason) {
        throw new Error(`Cannot evaluate "${this.expression}": ${reason}`);
    }

    /** @private */
    get token() {
        return this.tokens[this.position];
    }

    /** @private */
    accept(...tokens) {
        return tokens.includes(this.token) ? this.tokens[this.position++] : null;
    }

    /** @private */
    sum() {
        let left = this.product();
        for (let sign; (sign = this.accept('+', '-'));) {
            const right = this.product();
            const factor = sign === '+' ? 1 : -1;
            left = { re: left.re + factor * right.re, im: left.im + factor * right.im };
        }
        return left;
    }

    /** @private */
    product() {
        let left = this.signed();
        for (;;) {
            if (this.accept('/')) {
                const right = this.signed();
                const size = right.re * right.re + right.im * right.im;
                left = {
                    re: (left.re * right.re + left.im * right.im) / size,
                    im: (left.im * right.re - left.re * right.im) / size
                };
            } else if (this.accept('*') || this.startsFactor()) {
                const right = this.signed();
                left = {
                    re: left.re * right.re - left.im * right.im,
                    im: left.re * right.im + left.im * right.re
                };
            } else {
                return left;
            }
        }
    }

    /**
     * A number may be written directly before a name or a bracket: 2pi, 2(1+pi)
     * @private
     */
    startsFactor() {
        return /^[\d.]/.test(this.tokens[this.position - 1]) && /^[A-Za-z_(]/.test(this.token || '');
    }

    /** @private */
    signed() {
        const sign = this.accept('+', '-');
        if (!sign) return this.power();
        const value = this.signed();
        return sign === '+' ? value : { re: 0 - value.re, im: 0 - value.im };
    }

    /** @private */
    power() {
        const base = this.atom();
        if (!this.accept('^', '**')) return base;

        const exponent = this.signed();
        if (base.im !== 0) this.fail('powers need a real base');
        if (exponent.im === 0) return { re: Math.pow(base.re, exponent.re), im: 0 };
        if (base.re <= 0) this.fail('complex powers need a positive base');

        const size = Math.pow(base.re, exponent.re);
        const angle = exponent.im * Math.log(base.re);
        return { re: size * Math.cos(angle), im: size * Math.sin(angle) };
    }

    /** @private */
    atom() {
        const token = this.token;
        if (token === undefined) this.fail('it ends too early');
        this.position++;

        if (token === '(') return this.closeBracket(this.sum());
        if (/^[\d.]/.test(token)) return { re: Number(token), im: 0 };

        if (Object.hasOwn(this.variables, token)) {
            const value = this.variables[token];
            return typeof value === 'number' ? { re: value, im: 0 } : value;
        }
        const name = token.toLowerCase();
        if (Object.hasOwn(FUNCTIONS, name)) {
            if (!this.accept('(')) this.fail(`"${token}" needs brackets`);
            const argument = this.closeBracket(this.sum());
            if (argument.im !== 0) this.fail(`"${token}" needs a real value`);
            return { re: FUNCTIONS[name](argument.re), im: 0 };
        }
        if (Object.hasOwn(CONSTANTS, name)) return CONSTANTS[name];

        return this.fail(/^[A-Za-z_]/.test(token) ? `unknown name "${token}"` : `unexpected "${token}"`);
    }

    /** @private */
    closeBracket(value) {
        if (!this.accept(')')) this.fail('a closing bracket is missing');
        return value;
    }
}
