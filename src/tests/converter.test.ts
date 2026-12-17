import { expect, expectTypeOf, it, test } from "vitest";
import { latexParser } from "latex-parser";
import {
    convertToString,
    FuckedToken,
    needsMultiplication,
    parseEntireCalculation,
    stripLetters
} from "../converter";

test("basic multiplication detection with numbers", async () => {
    let tokens: FuckedToken[] = latexParser.parse("4+2").value as FuckedToken[];
    expect(needsMultiplication(tokens[0], undefined, "")).toBe(false);

    tokens = latexParser.parse("8-16.5").value as FuckedToken[];
    expect(needsMultiplication(tokens[0], undefined, "")).toBe(false);

    tokens = latexParser.parse("8\\pi").value as FuckedToken[];
    expect(needsMultiplication(tokens[1], tokens[0], "")).toBe(true);
});

test("basic multiplication detection with division", async () => {
    let tokens: FuckedToken[] = latexParser.parse("\\frac{4}{8}\\pi").value as FuckedToken[];
    expect(needsMultiplication(tokens[1], tokens[0], "")).toBe(true);
    tokens = latexParser.parse("\\frac{4}{8}+8").value as FuckedToken[];
    expect(needsMultiplication(tokens[1], tokens[0], "")).toBe(false);
    tokens = latexParser.parse("\\frac{4}{8}-8").value as FuckedToken[];
    expect(needsMultiplication(tokens[1], tokens[0], "")).toBe(false);
});

test("multiplication detection with two functions", async () => {
    let tokens = latexParser.parse("\\sin (50)\\sin(20)").value as FuckedToken[];
    expect(needsMultiplication(tokens[1], tokens[0], "")).toBe(false);
    expect(needsMultiplication(tokens[2], tokens[1], "")).toBe(true);
    tokens = latexParser.parse("\\sin (50)+\\sin(20)").value as FuckedToken[];
    expect(needsMultiplication(tokens[2], tokens[1], "")).toBe(false);
});

test("simple division", async () => {
    expect(await parseEntireCalculation("\\frac{4}{8}")).toBe("(4/8)");
});

test("nested division", async () => {
    expect(await parseEntireCalculation("\\frac{\\frac{4}{8}}{\\frac{4}{8}}")).toBe(
        "(((4/8))/((4/8)))"
    );
    expect(await parseEntireCalculation("\\frac{\\frac{4}{8}}{\\frac{4}{\\frac{4}{8}}}")).toBe(
        "(((4/8))/((4/((4/8)))))"
    );

    expect(await parseEntireCalculation("\\frac{1}{5\\cdot \\frac{1}{1{,}5}}")).toBe(
        "(1/(5*(1/1.5)))"
    );

    expect(await parseEntireCalculation("\\frac{1}{1\\cdot \\frac{1}{8Pi}}")).toBe(
        "(1/(1*(1/(8*pi))))"
    );
});

test("division with multiplication", async () => {
    expect(await parseEntireCalculation("\\frac{4}{8}\\pi")).toBe("(4/8)*pi");
    expect(await parseEntireCalculation("\\frac{4}{8}(5-2)")).toBe("(4/8)*(5-2)");
});

test("division with exponents", async () => {
    expect(await parseEntireCalculation("(\\frac{2}{3})^{5-1}")).toBe("((2/3))^(5-1)");
    expect(await parseEntireCalculation("(\\frac{(\\frac{2}{4})^2}{3})^{5-1}")).toBe(
        "(((((2/4))^2)/3))^(5-1)"
    );
});

test("division with inner functions", async () => {
    expect(await parseEntireCalculation("\\frac{\\frac{2}{8}}{Pi\\cdot8}")).toBe(
        "(((2/8))/(pi*8))"
    );
});

test("simple multiplication", async () => {
    expect(await parseEntireCalculation("8\\cdot8")).toBe("8*8");
    expect(await parseEntireCalculation("-8\\cdot8")).toBe("-8*8");
    expect(await parseEntireCalculation("-8\\cdot-8")).toBe("-8*-8");
});

test("multiplication with functions on one side", async () => {
    expect(await parseEntireCalculation("52\\sin(52)")).toBe("52*sin(52)");
    expect(await parseEntireCalculation("(52\\cdot52)\\sin(52)")).toBe("(52*52)*sin(52)");
    expect(await parseEntireCalculation("\\frac{52}{52}\\sin(52)")).toBe("(52/52)*sin(52)");
    expect(
        await parseEntireCalculation("\\sin \\left(50\\right)\\cdot \\cos \\left(20\\right)")
    ).toBe("sin(50)*cos(20)");
    expect(
        await parseEntireCalculation("\\sin \\left(50\\right)\\cdot \\cos \\left(20\\right)")
    ).toBe("sin(50)*cos(20)");

    expect(
        await parseEntireCalculation(
            "5+\\left(\\sin \\left(50\\right)\\cdot \\cos \\left(20\\right)\\right)"
        )
    ).toBe("5+(sin(50)*cos(20))");
});

test("multiplication with functions on both sides", async () => {
    expect(
        (await parseEntireCalculation("\\sin \\left(50\\right)\\sin \\left(20\\right)")).replaceAll(
            " ",
            ""
        )
    ).toBe("sin(50)*sin(20)");
});

test("exponents", async () => {
    expect(await parseEntireCalculation("2^2")).toBe("2^2");
    expect(await parseEntireCalculation("2^{2.5}")).toBe("2^(2.5)");
    expect(await parseEntireCalculation("2^{\\frac{2.5}{8}}")).toBe("2^((2.5/8))");
    expect(await parseEntireCalculation("8^{12}+8")).toBe("8^(12)+8");
    expect(await parseEntireCalculation("8^{-2}")).toBe("8^(-2)");
    expect(await parseEntireCalculation("8^{-2}", { stripLetters: true })).toBe("8^(-2)");
});

test("basic sqrt", async () => {
    expect(await parseEntireCalculation("\\sqrt{25}")).toBe("√(25;2)");
    expect(await parseEntireCalculation("\\sqrt[3]{100}")).toBe("√(100;3)");
    expect(await parseEntireCalculation("8\\sqrt{8}")).toBe("8*√(8;2)");
    expect(await parseEntireCalculation("\\sqrt{2}^2")).toBe("√(2;2)^2");
});

test("sqrt with nested values", async () => {
    expect(await parseEntireCalculation("\\sqrt{\\frac{100}{4}}")).toBe("√((100/4);2)");
    expect(await parseEntireCalculation("\\sqrt{\\frac{100\\cdot8}{4}}")).toBe("√(((100*8)/4);2)");
    expect(await parseEntireCalculation("\\sqrt{2{,}5\\cdot10}")).toBe("√(2.5*10;2)");
    expect(await parseEntireCalculation("\\sqrt{8}\\cdot5")).toBe("√(8;2)*5");
    expect(await parseEntireCalculation("\\sqrt{\\frac{100}{4}}\\cdot8")).toBe("√((100/4);2)*8");
});

test("simple factorial", async () => {
    expect(await parseEntireCalculation("5!", { allowBSectionTools: true })).toBe("(5*4*3*2*1)");
    expect(await parseEntireCalculation("8!", { allowBSectionTools: true })).toBe(
        "(8*7*6*5*4*3*2*1)"
    );
});

test("advanced factorial", async () => {
    expect(await parseEntireCalculation("(5-2)!", { allowBSectionTools: true })).toBe("(3*2*1)");
    expect(await parseEntireCalculation("(8-2)!", { allowBSectionTools: true })).toBe(
        "(6*5*4*3*2*1)"
    );
    expect(await parseEntireCalculation("(10/2)!", { allowBSectionTools: true })).toBe(
        "(5*4*3*2*1)"
    );
    expect(await parseEntireCalculation("5!(4-2)", { allowBSectionTools: true })).toBe(
        "(5*4*3*2*1)*(4-2)"
    );
    expect(await parseEntireCalculation("5!*(4-2)", { allowBSectionTools: true })).toBe(
        "(5*4*3*2*1)*(4-2)"
    );
    expect(await parseEntireCalculation("5!5!", { allowBSectionTools: true })).toBe(
        "(5*4*3*2*1)*(5*4*3*2*1)"
    );
    expect(await parseEntireCalculation("3!(5-3)!", { allowBSectionTools: true })).toBe(
        "(3*2*1)*(2*1)"
    );
    expect(await parseEntireCalculation("5-3!", { allowBSectionTools: true })).toBe("5-(3*2*1)");
    expect(await parseEntireCalculation("0!", { allowBSectionTools: true })).toBe("(0)");
    expect(await parseEntireCalculation("\\sqrt{25}-5!", { allowBSectionTools: true })).toBe(
        "√(25;2)-(5*4*3*2*1)"
    );
});

test("test stripping letters", async () => {
    expect(await parseEntireCalculation("5N\\cdot8kg", { stripLetters: true })).toBe("5*8");
    expect(await parseEntireCalculation("5\\cdot8kg", { stripLetters: true })).toBe("5*8");
    expect(await parseEntireCalculation("5Pi", { stripLetters: true })).toBe("5*pi");
    expect(await parseEntireCalculation("5N\\cdot8kg^2", { stripLetters: true })).toBe("5*8^2");
    expect(await parseEntireCalculation("0{,}005kg", { stripLetters: true })).toBe("0.005");
    expect(await parseEntireCalculation("0{,}005€", { stripLetters: true })).toBe("0.005");
});

test("logarithms basic", async () => {
    expect(await parseEntireCalculation("\\log 20")).toBe("log(20)");
    expect(await parseEntireCalculation("\\lg 20")).toBe("lg(20)");
    expect(await parseEntireCalculation("\\ln 20")).toBe("ln(20)");
});

test.each([["sin"], ["cos"], ["tan"], ["arcsin"], ["arccos"], ["arctan"]])(
    "functions that require parenthesis $0",
    async mathFunc => {
        expect(await parseEntireCalculation(`\\${mathFunc}(50)`)).toBe(`${mathFunc}(50)`);
        expect(await parseEntireCalculation(`\\${mathFunc}(50)`, { stripLetters: true })).toBe(
            `${mathFunc}(50)`
        );
        expect(await parseEntireCalculation(`\\${mathFunc} 50`)).toBe(`${mathFunc}(50)`);
        expect(await parseEntireCalculation(`\\${mathFunc}(50\\cdot2)`)).toBe(`${mathFunc}(50*2)`);
        expect(await parseEntireCalculation(`\\${mathFunc}(50)\\cdot2`)).toBe(`${mathFunc}(50)*2`);
        expect(await parseEntireCalculation(`\\${mathFunc}50+2`)).toBe(`${mathFunc}(50)+2`);
        expect(await parseEntireCalculation(`\\${mathFunc}(50+2)`)).toBe(`${mathFunc}(50+2)`);
        expect(await parseEntireCalculation(`\\${mathFunc} 50\\cdot8`)).toBe(`${mathFunc}(50)*8`);
        expect(await parseEntireCalculation(`\\${mathFunc}(\\frac{50}{2})`)).toBe(
            `${mathFunc}((50/2))`
        );
        expect(await parseEntireCalculation(`\\${mathFunc}(\\frac{50}{\\frac{2}{2}})`)).toBe(
            `${mathFunc}((50/((2/2))))`
        );
        expect(await parseEntireCalculation(`\\${mathFunc} \\frac{50}{\\frac{2}{2}}`)).toBe(
            `${mathFunc}(50/((2/2)))`
        );
        expect(await parseEntireCalculation(`\\${mathFunc} 20\\cdot 8`)).toBe(`${mathFunc}(20)*8`);
    }
);

test("binoms", async () => {
    expect(await parseEntireCalculation("\\binom{5}{3}", { allowBSectionTools: false })).toBe("");
    expect(await parseEntireCalculation("\\binom{5}{3}", { allowBSectionTools: true })).toBe(
        "(((5*4*3*2*1))/((3*2*1)*(2*1)))"
    );

    expect(await parseEntireCalculation("\\binom{5}{3}\\cdot8", { allowBSectionTools: true })).toBe(
        "(((5*4*3*2*1))/((3*2*1)*(2*1)))*8"
    );
});

test("hard all-in-ones", async () => {
    expect(
        await parseEntireCalculation("15{,}5\\cdot \\frac{12}{8^2}+\\sin 20+5\\sqrt{25}-5!", {
            allowBSectionTools: true,
            stripLetters: true
        })
    ).toBe("15.5*(12/8^2)+sin(20)+5*√(25;2)-(5*4*3*2*1)");
    expect(
        await parseEntireCalculation("\\frac{110N\\cdot45s\\cdot10^{-3}}{2}", {
            stripLetters: true
        })
    ).toBe("((110*45*10^(-3))/2)");
    expect(
        await parseEntireCalculation(
            "\\frac{1}{2}\\cdot 71kg\\cdot 28^2-71kg\\cdot 9{,}81ms\\cdot 66m",
            { stripLetters: true }
        )
    ).toBe("(1/2)*71*28^2-71*9.81*66");
});

test("nested exponents", async () => {
    expect(await parseEntireCalculation("8^{4-2}")).toBe("8^(4-2)");
    expect(await parseEntireCalculation("8^{4\\cdot2}")).toBe("8^(4*2)");
    expect(await parseEntireCalculation("71kg\\cdot28^2-71kg", { stripLetters: true })).toBe(
        "71*28^2-71"
    );
    expect(
        await parseEntireCalculation("71kg\\cdot28^{2\\cdot2}-71kg", { stripLetters: true })
    ).toBe("71*28^(2*2)-71");
});

test("stripping letters", async () => {
    const res = await parseEntireCalculation("71kg\\cdot8pi");
    expect(stripLetters(res)).toBe("71*8*pi");
});

test("non-explicit multiplication", async () => {
    expect(await parseEntireCalculation("5\\left(20-1\\right)")).toBe("5*(20-1)");
    expect(await parseEntireCalculation("\\left(5-2\\right)\\left(8-2\\right)")).toBe(
        "(5-2)*(8-2)"
    );
    expect(
        await parseEntireCalculation("\\frac{25000\\left(1-1{,}015^{35}\\right)}{1-1{,}015}")
    ).toBe("((25000*(1-1.015^(35)))/(1-1.015))");
});

test("logarithms", async () => {
    expect(await parseEntireCalculation("\\log_{15}50625")).toBe("(log(50625)/log(15))");
    expect(await parseEntireCalculation("\\log_2256")).toBe("(log(256)/log(2))");
    expect(await parseEntireCalculation("8\\log_2256")).toBe("8*(log(256)/log(2))");
    expect(await parseEntireCalculation("\\log _2\\left(10000000\\right)")).toBe(
        "(log(10000000)/log(2))"
    );
});

test("infinite repeating", async () => {
    expect(await parseEntireCalculation("1,66...")).toBe("1,6666666");
    expect(await parseEntireCalculation("\\frac{1,66...}{2}")).toBe("(1,6666666/2)");
});

test("spaces in numbers", async () => {
    expect(await parseEntireCalculation("120\\ 000\\cdot500\\ 500")).toBe("120000*500500");
});
