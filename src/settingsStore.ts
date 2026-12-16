import { logg } from "./loggy";

export const VERSION = "0.4.6";

export interface BugReport {
    inputText: string;
    outputText: string;
    caseId: string;
    versionSubmitted: string;
}

export interface InternalSettings {
    _latestAckVersion: string | undefined;
    _installId: string | undefined;
    _bugReports: BugReport[];
    _acceptedPrivacy: boolean | undefined;
    _hasInitialized: boolean;
}

export interface SettingsTypes extends InternalSettings {
    "remove-characters": boolean;
    "hide-green-dot": boolean;
    "hide-loaded": boolean;
    "equals-strategy": "left" | "right" | "longer";
    "lang-select": "fi" | "en";
    "hide-error-prompt": boolean;
    "always-convert": boolean;
    "b-tools": boolean;
    "hide-patch-notes": boolean;
}

export const DefaultValues: SettingsTypes = {
    "remove-characters": false,
    "always-convert": false,
    "b-tools": false,
    "hide-error-prompt": false,
    "hide-green-dot": false,
    "hide-loaded": false,
    "equals-strategy": "longer",
    "lang-select": "fi",
    "hide-patch-notes": false,
    "_acceptedPrivacy": undefined,
    "_installId": undefined,
    "_latestAckVersion": undefined,
    "_bugReports": [],
    "_hasInitialized": false
};

export default class Settings {
    private static instance: Settings;

    private async initSettings() {
        if ((await this.getSetting("_acceptedPrivacy")) !== undefined) {
            await this.setSetting("_hasInitialized", true);
        }
        if (
            (await this.getSetting("_acceptedPrivacy")) === true &&
            !(await this.getSetting("_installId"))
        ) {
            logg("info", "Setting random install id");
            this.setSetting("_installId", randomString(8));
        }

        if (!(await this.getSetting("_hasInitialized"))) {
            logg("info", "Setting up ack version");
            await this.setSetting("_latestAckVersion", VERSION);
            await this.setSetting("_hasInitialized", true);
        }

        await this.populateWithDefaults();
    }

    private async populateWithDefaults() {
        logg("info", "Checking for missing settings...");
        const settingsInBrowser = await browser.storage.sync.get(null);

        for (const _key of Object.keys(DefaultValues)) {
            const key = _key as keyof SettingsTypes;

            if (settingsInBrowser[key] === undefined && DefaultValues[key] !== undefined) {
                logg("info", `Found missing setting ${key}`);

                this.setSetting(key, DefaultValues[key]);
            }
        }
    }

    public static async getInstance(): Promise<Settings> {
        if (!Settings.instance) {
            Settings.instance = new Settings();
        }

        await Settings.instance.initSettings();

        return Settings.instance;
    }

    public async getAllSettings(): Promise<SettingsTypes> {
        return (await browser.storage.sync.get(null)) as SettingsTypes;
    }

    public async setSetting<K extends keyof SettingsTypes, V extends SettingsTypes[K]>(
        key: K,
        value: V
    ): Promise<boolean | void> {
        logg("info", `Setting setting: ${key}->${value}`);
        const object: any = {};
        object[key] = value;

        return await browser.storage.sync.set(object);
    }

    public async addBugReport(report: BugReport) {
        logg("info", `Adding bug report to settings...`);
        const reports = await this.getSetting("_bugReports");
        reports.push(report);
        await this.setSetting("_bugReports", reports);
    }

    public async getBugReports(): Promise<BugReport[]> {
        logg("info", "Getting bug reports...");
        return await this.getSetting("_bugReports");
    }

    public async removeBugReport(report: BugReport) {
        const reports = await this.getSetting("_bugReports");
        await this.setSetting(
            "_bugReports",
            reports.filter(rep => rep.caseId !== report.caseId)
        );
    }

    public async getSetting<K extends keyof SettingsTypes>(key: K): Promise<SettingsTypes[K]> {
        const value = await browser.storage.sync.get(key);
        const settingValue = value[key];
        return settingValue === undefined ? DefaultValues[key] : (settingValue as SettingsTypes[K]);
    }
}

// https://stackoverflow.com/questions/1349404/generate-a-string-of-random-characters
export function randomString(length: number): string {
    let result = "";
    let characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    for (var i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    return result;
}
