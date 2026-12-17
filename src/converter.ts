import { latexParser } from "latex-parser";
import { Notification } from "./ui/notifications";
import { t } from "./localization";
import { Parser } from "expr-eval";
import { logg } from "./loggy";

interface FuckedArg {
    type: string;
    latex: { text?: string; latex?: string; arguments?: FuckedArg[]; type: string }[];
}

const funcsWithParenthesis = ["sin", "cos", "tan", "arcsin", "arccos", "arctan", "log", "ln", "lg"];

export interface Options {
    stripLetters?: boolean;
    allowBSectionTools?: boolean;
}

export interface FuckedToken {
    type: string;
    arguments: FuckedArg[];
    name?: string;
    text?: string;
}

export function needsMultiplication(
    current: FuckedToken,
    last: FuckedToken | undefined,
    currentOutput: string,
    tokenTree: FuckedToken[] = []
): boolean {
    if (last === undefined) {
        logg("verbose", "Deny: no last token");
        return false;
    }
    if (currentOutput.trimEnd().endsWith("*") || currentOutput.trimEnd().endsWith("(")) {
        logg("verbose", "Deny: endswith * or (");
        console.debug("Current output already has * or ends with (");
        return false;
    }
    if (/^(\+|\-|\*|\/)/.test(current.text || "")) {
        logg("verbose", "Deny: regex for +-*/ start");
        return false;
    }

    const targetCurrentText = current.name || current.text!;
    const targetPrevText = last.name || last.text!;
    if (targetCurrentText === ")" || targetCurrentText === "(") {
        logg("verbose", "Deny: Current is ) or (");
        return false;
    }
    if (
        (targetCurrentText.startsWith("(") || targetCurrentText.endsWith(")")) &&
        funcsWithParenthesis.includes(last.name || "")
    ) {
        logg("verbose", "Deny: Crrent target ends- or startswith () and last was func w parens");
        return false;
    }
    if (last.name === "sqrt") {
        logg("verbose", "Deny: last=sqrt");
        return false;
    }
    if (targetPrevText.endsWith("(")) {
        logg("verbose", "Deny: previous endswith (");
        return false;
    }

    if (last.name === "frac" && tokenTree.at(-1)?.name === "frac") {
        logg("verbose", "Deny: last=frac & latest frac (is inside fraction)");
        return false;
    }

    if ((current.text?.replaceAll(")", "").replaceAll("(", "") ?? [])[0] === "^") {
        logg("verbose", "Deny: now is start of exponent");
        return false;
    }

    if (last.type === "TeXRaw") {
        if (last.text!.endsWith("+") || last.text!.endsWith("-") || last.text!.endsWith("^")) {
            logg("verbose", "Deny: last TeXRaw & (lastText+ | lastText- | lastText^)");
            return false;
        }

        if (current.type === "TeXComm" || !!Number(last.text)) {
            logg("verbose", "Allow: last TeXRaw & now TeXComm | last number");
            return true;
        }
    } else if (last.type === "TeXComm") {
        if (last.name === "cdot") {
            logg("verbose", "Deny: last cdot");
            return false;
        }
        if (current.type === "TeXComm") {
            if (funcsWithParenthesis.includes(last.name!)) {
                logg("verbose", "Deny: is in funcs w parenthesis");
                return false;
            }
            if (tokenTree.at(-1)?.name === "sqrt") {
                logg("verbose", "Deny: Latest token sqrt");
                return false;
            }
            if (last.name === "frac" && current.name === "frac") {
                logg("verbose", "Deny: now & last is `frac`");
                return false;
            }

            logg("verbose", "Allow: last=TeXComm & current=TeXComm");
            return true;
        } else {
            logg("verbose", "Allow: passed TeXComm test");
            return true;
        }
    }

    return false;
}

function breakupCalculation(input: string): string[] {
    return input.split(/(?<!\([^\)]*)(\+|\-|\*|\/)/);
}

export async function convertToString(
    token: FuckedToken,
    previousToken: FuckedToken | undefined,
    tokenTree: FuckedToken[] = [],
    options: Options = {}
): Promise<[string, FuckedToken]> {
    console.log(
        `|${"----".repeat(tokenTree.length)}+ ${token.name || token.text}=${token.type} (prev: ${previousToken?.name || previousToken?.text}=${previousToken?.type});${tokenTree.map(a => a.name || a.text).join("->")}`
    );
    let output = "";

    if (token.type === "TeXRaw") {
        // const stripLettersRegex = /(([0-9.]+)[A-Za-z]+(.*))/;
        // if (options.stripLetters) {
        //     while(stripLettersRegex.test(token.text!)) {
        //         const result = stripLettersRegex.exec(token.text!)!;
        //         token.text = token.text!.replace(result[1], result[2]);
        //     }
        // }

        // claude regex since it got a bit out of hand
        const inexplicitParensRegex =
            /(\d+(?:\.\d+)?|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))/;

        if (
            previousToken &&
            funcsWithParenthesis.includes(previousToken.name || "") &&
            !token.text!.startsWith("(")
        ) {
            const funcArguments = breakupCalculation(token.text!);
            token.text = "(" + funcArguments[0] + ")" + funcArguments.slice(1).join("");
        }

        if (token.text?.includes("!") && !options.allowBSectionTools) {
            new Notification(await t("b_tools_warning", { token: "!" }), 15000, "error").show();
        }

        if (inexplicitParensRegex.test(token.text!)) {
            const result = inexplicitParensRegex.exec(token.text!)!;
            token.text = result[1] + "*" + result[2];
        }

        if (token.text?.includes("!") && options.allowBSectionTools) {
            const parts = breakupCalculation(token.text!);
            logg("info", `Broken up calculation parts: ${JSON.stringify(parts)}`);

            let targetIndex = 0;
            let targetPart = "";
            for (let i = 0; i < parts.length; i++) {
                const part = parts[i];
                if (!part.includes("!")) {
                    continue;
                }
                targetIndex = i;
                targetPart = part;
                break;
            }

            logg("info", `targetIndex, targetPart: ${targetIndex},${targetPart}`);
            const [before, after, empty] = targetPart.split("!", 3);

            logg("info", `Before, after, empty !: ${JSON.stringify([before, after, empty])}`);

            const innerValue = await parseEntireCalculation(before, options);
            const outerValue: string | undefined =
                (after?.length || 0) >= 1
                    ? await parseEntireCalculation(
                          after + (empty === undefined ? "" : "!"),
                          options
                      )
                    : undefined;

            try {
                var value: number = Parser.evaluate(innerValue);
            } catch (error) {
                logg("error", error);
                throw new Error(await t("error_parser", { error: error as string }));
            }
            logg("info", `Factorial value: ${value}`);
            if (value === 0) {
                output = "0*";
            } else {
                for (let i = value; i > 0; i--) {
                    output += i + "*";
                }
            }
            output = `${parts.slice(0, targetIndex).join("")}(${output.slice(0, output.length - 1)})${outerValue ? (outerValue.startsWith("*") ? "" : "*") + outerValue : ""}${parts.slice(targetIndex + 1).join("")}`;
        } else {
            output += token.text;
        }
    } else if (token.type === "TeXComm") {
        switch (token.name) {
            case "cdot": {
                output += "*";
                break;
            }
            case "frac": {
                let result: (string | undefined)[] = [undefined, undefined];

                for (let i = 0; i < token.arguments.length; i++) {
                    const arg = token.arguments[i];
                    let tempResult = "";
                    let lastToken = undefined;

                    for (let j = 0; j < arg.latex.length; j++) {
                        const [value, parsedToken] = await convertToString(
                            arg.latex.flat(Infinity)[j] as FuckedToken,
                            lastToken || token,
                            [...tokenTree, token],
                            options
                        );
                        tempResult += value;
                        lastToken = parsedToken;
                    }
                    if (/[\*\-\+\/]/.test(tempResult)) {
                        tempResult = `(${tempResult})`;
                    }
                    result[i] = tempResult;
                }

                output += `(${result[0]}/${result[1]})`;

                break;
            }
            case "sqrt": {
                let nthRoot = "2";
                let value = "";
                let lastToken = undefined;

                for (const arg of token.arguments) {
                    if (arg.type === "OptArg") {
                        nthRoot = arg.latex[0].text!;
                    } else {
                        for (const secondArg of arg.latex) {
                            const [parsedValue, parsedToken] = await convertToString(
                                secondArg as FuckedToken,
                                lastToken || token,
                                [...tokenTree, token],
                                options
                            );
                            lastToken = parsedToken;
                            value += parsedValue;
                        }
                    }
                }

                output += `√(${value};${nthRoot})`;
                break;
            }
            case "pi":
            case "Pi": {
                output += "pi";
                break;
            }

            case "sin":
            case "cos":
            case "tan":
            case "arcsin":
            case "arccos":
            case "arctan":
            case "log":
            case "lg":
            case "ln": {
                output += token.name;
                break;
            }

            case "binom": {
                if (!options.allowBSectionTools) {
                    new Notification(
                        await t("b_tools_warning", { token: "binom" }),
                        15000,
                        "warn"
                    ).show();
                    break;
                }
                // n=5, k=3
                const firstArgN = token.arguments[0].latex[0];
                const secondArgK = token.arguments[1].latex[0];
                const transformedStatement = `\\frac{${firstArgN.text}!}{${secondArgK.text}!(${firstArgN.text}-${secondArgK.text})!}`;
                logg("info", `Transformed binom into "${transformedStatement}"`);

                output += await parseEntireCalculation(transformedStatement, options);
                break;
            }

            default: {
                new Notification(
                    await t("notification_unrecogn_token", { token: token.name! }),
                    8000,
                    "error"
                ).show();
                break;
            }
        }
    }

    if (needsMultiplication(token, previousToken, output, tokenTree)) {
        output = "*" + output;
    }

    return [output, token];
}

export function stripLetters(parsed: string): string {
    const stripRegex = /([0-9]+)(?!pi|e|.*(sin|cos|tan)|log|ln|lg)([A-Za-z€]+)/;
    let result = parsed;
    let parsedRegexPart = stripRegex.exec(parsed);
    let iters = 0;
    while (parsedRegexPart && iters < 1024 * 8) {
        if (!parsedRegexPart[1]) continue;
        logg("info", `(${iters}) Strip leters regex parts: ${parsedRegexPart}`);
        const shit = parsedRegexPart[1];
        if (shit === "pi" || shit === "e") {
            break;
        }
        result = result.replace(parsedRegexPart[0], shit);
        parsedRegexPart = stripRegex.exec(result);

        iters++;
    }
    return result;
}

export async function parseEntireCalculation(calc: string, options: Options = {}): Promise<string> {
    calc = calc
        .replaceAll("\\left", "")
        .replaceAll("\\right", "")
        .replaceAll("\\ ", "")
        .replaceAll(" ", "")
        .replaceAll("{,}", ".")
        .replaceAll("°", "")
        .replaceAll("\\pi", "pi")
        .replaceAll("\\Pi", "Pi")
        .replaceAll("Pi", "\\Pi")
        .replaceAll("pi", "\\pi")
        .replaceAll(" ", "")
        .toString();

    logg("info", `Processed calculation: ${calc}`);

    if (options.stripLetters) {
        options.stripLetters = false;
        const result = await parseEntireCalculation(calc, options);
        return await stripLetters(result);
    }
    let lastToken: FuckedToken | undefined = undefined;
    let output = "";

    // gpt made regex
    const exponentParensRegex = /(.*)\^\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}(.*)/;
    while (exponentParensRegex.test(calc)) {
        const result = exponentParensRegex.exec(calc)!;
        const oldCalc = calc;
        calc = `${result[1]}^(${result[2]})${result[3] ?? ""}`;
        logg("info", `Rewrote power: ${oldCalc}->${calc}`);
    }

    const logartihmRegex = /(.*)\\log_(\{[0-9]+\}|[0-9]{1,1})([0-9]+|\([0-9]+\))(.*)/;
    while (logartihmRegex.test(calc)) {
        const result = logartihmRegex.exec(calc)!;
        const oldCalc = calc;
        calc = `${result[1]}\\frac{\\log(${result[3].replaceAll("(", "").replaceAll(")", "")})}{\\log(${result[2]})}${result[4] ?? ""}`;
        logg("info", `Rewrote logarithm: ${oldCalc}->${calc}`);
    }

    const infiniteRepeatingRegex = /(.*)([0-9]+(?:\.|\,){1}[0-9]+)\.{3}(.*)/;
    while (infiniteRepeatingRegex.test(calc)) {
        const result = infiniteRepeatingRegex.exec(calc)!;
        const oldCalc = calc;
        calc = `${result[1] ?? ""}${result[2] + result[2][result[2].length - 1].repeat(5)}${result[3] ?? ""}`;
        logg("info", `Rewrote infinite repeating: ${oldCalc}->${calc}`);
    }

    const tokens = latexParser.parse(calc);

    if (!tokens.value) {
        logg("error", `No token value: ${JSON.stringify(calc)}\n${JSON.stringify(tokens)}`);
        throw new Error("No token value");
    }

    for (const token of tokens.value!.flat(Infinity)) {
        const [val, parsedToken] = await convertToString(
            token as FuckedToken,
            lastToken,
            undefined,
            options
        );
        lastToken = parsedToken;
        output += val;
        lastToken = token as FuckedToken;
    }

    return output;
}
