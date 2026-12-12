export type LogLevel = "verbose" | "fetch" | "info" | "warn" | "error";

function getLevelStyling(level: LogLevel): string {
    let css = "font-weight: bold;";
    switch (level) {
        case "verbose":
            css += "color: #2a78f5;";
            break;
        case "fetch":
            css += "color: gray;";
            break;
        case "info":
            css += "color: #15e002;";
            break;
        case "warn":
            css += "color: orange;";
            break;
        case "error":
            css += "color: red;";
            break;
    }

    return css;
}

export function logg(level: LogLevel, message: any, styling: string[] = []) {
    console.log(`%c[${level.toUpperCase()}]%c: ${message}`, getLevelStyling(level), "", ...styling);
}
