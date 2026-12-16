import en from "./localization/en.json";
import fi from "./localization/fi.json";
import patchNotes from "./meta/updates.json";

import Settings from "./settingsStore";

try {
    window;
    var isBrowser = true;
} catch (e) {
    var isBrowser = false;
}

const LOCALES: { [key: string]: Map<string, string> } = {
    en: new Map(Object.entries(en)),
    fi: new Map(Object.entries(fi))
};

async function getLocale(): Promise<string> {
    if (!isBrowser) return "en";
    const settings = await Settings.getInstance();
    return settings.getSetting("lang-select");
}

export async function t(
    key: string,
    vars: { [key: string]: string } = {},
    language: string | undefined = undefined
): Promise<string> {
    const lang: string = language || (await getLocale());

    const languageKeys = LOCALES[lang || "en"];

    let value = languageKeys.get(key) || key;

    const varKeys = new Map(Object.entries(vars));
    for (const key of Array.from(varKeys.keys())) {
        value = value.replaceAll(`{${key as string}}`, varKeys.get(key as string) as string);
    }
    return value;
}

function formatUpdateSection(language: string, key: "features" | "fixes", version: string) {
    let outputHtml = "";
    // @ts-ignore
    const notes = patchNotes[version];
    for (const point of notes[key]) {
        outputHtml += `<li>${point[language]}</li>`;
    }

    return outputHtml;
}

export async function formatChangeNotes(targetVersion: string): Promise<string | undefined> {
    const lang: string = await getLocale();

    // @ts-ignore
    if (patchNotes[targetVersion] === undefined) {
        return undefined;
    }

    const text = `
    <h3 style="font-size: 1.5rem; font-weight: 600;">${await t("updated_new_feats_h")}</h3>
    <ul style="margin-left: 32px; list-style: disc;">
    ${await formatUpdateSection(lang, "features", targetVersion)}
    </ul>
    <h3 style="font-size: 1.5rem; font-weight: 600;">${await t("updated_fixes_h")}</h3>
    <ul style="margin-left: 32px; list-style: disc;">
    ${await formatUpdateSection(lang, "fixes", targetVersion)}
    </ul>
    `;

    return text;
}

export async function localizeAll() {
    const lang: string = await getLocale();

    const languageKeys = LOCALES[lang || "en"];

    // the for loop for some reason wouldnt work with for(const [k,v] of languageKeys(.entries())) so using this.
    for (const key of Array.from(languageKeys.keys())) {
        const targetElement = document.getElementById(key);
        if (!targetElement) {
            continue;
        }
        targetElement.innerHTML = await t(key, undefined, lang)!;
    }
}
