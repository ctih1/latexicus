import { localizeAll } from "./localization";
import { logg } from "./loggy";
import Settings, { DefaultValues, SettingsTypes } from "./settingsStore";

try {
    window;
    var isBrowser = true;
} catch (e) {
    var isBrowser = false;
}

async function updatePrivacySection() {
    const privacyScreen = document.getElementById("privacy-screen")!;

    const settings = await Settings.getInstance();
    logg("info", `Current privacy: ${await settings.getSetting("_acceptedPrivacy")}`);

    if ((await settings.getSetting("_acceptedPrivacy")) === undefined) {
        logg("info", "User not ack privacy, prioritising privacy screen");
        document.getElementById("latexicus-header")!.after(privacyScreen);
    } else {
        document.getElementById("privacy-scren-anchor")!.after(privacyScreen);
    }

    const [privacyAccept, privacyDecline] = [
        document.getElementById("privacy_accept")!,
        document.getElementById("privacy_decline")!
    ];

    const currentSetting = await settings.getSetting("_acceptedPrivacy");

    if (currentSetting === false) {
        privacyDecline.style = "font-weight: 800;";
        privacyAccept.style = "font-weight: normal;";
    } else if (currentSetting === true) {
        privacyAccept.style = "font-weight: 800;";
        privacyDecline.style = "font-weight: normal;";
    }

    document.getElementById("install_id_value")!.innerText =
        (await settings.getSetting("_installId")) || "none";
    document.getElementById("saved_bug_reports_value")!.innerText = (
        await settings.getSetting("_bugReports")
    )
        .map(report => `${report.caseId}=v${report.versionSubmitted}`)
        .join(", ");
}

(async () => {
    const [privacyAccept, privacyDecline] = [
        document.getElementById("privacy_accept")!,
        document.getElementById("privacy_decline")!
    ];

    await updatePrivacySection();

    privacyAccept.onclick = async () => await bugReportConsent(true);
    privacyDecline.onclick = async () => await bugReportConsent(false);
})();

async function initializeSettings() {
    const settings = await Settings.getInstance();
    const allSettings = await settings.getAllSettings();

    for (const settingId of Object.keys(allSettings)) {
        if (settingId.startsWith("_")) continue;

        const targetElement: HTMLInputElement | null = document.getElementById(
            settingId
        ) as HTMLInputElement | null;

        if (!targetElement) {
            logg("warn", `Failed to initialize setting for ${settingId}`);
            continue;
        }

        const settingsValue = allSettings[settingId as keyof SettingsTypes];

        if (settingsValue === true) {
            targetElement.checked = true;
        } else if (settingsValue === false) {
            targetElement.checked = false;
        } else {
            targetElement.value = settingsValue as string;
        }

        targetElement.addEventListener("change", async _ => {
            const element = document.getElementById(settingId) as HTMLInputElement | null;
            if (!element) {
                logg("error", `Failed to hook change for "${settingId}".`);
                return;
            }

            await settings.setSetting(
                settingId as keyof SettingsTypes,
                element.value === "on" ? element.checked : element.value
            );
        });
    }

    updateEqualsStratVisualisation();
}

function updateEqualsStratVisualisation() {
    let equalsStratResult = "";
    switch ((document.getElementById("equals-strategy")! as HTMLInputElement).value) {
        case "left":
            equalsStratResult = "120*2*3";
            break;
        case "right":
            equalsStratResult = "240*2";
            break;
        case "longer":
            equalsStratResult = "120*2*3";
            break;
    }

    document.getElementById("processed-result")!.innerText = equalsStratResult;
}

async function bugReportConsent(mode: boolean) {
    logg("info", `Bug report consent: ${mode}`);
    const settings = await Settings.getInstance();
    await settings.setSetting("_acceptedPrivacy", mode);

    await updatePrivacySection();
}

document
    .getElementById("equals-strategy")!
    .addEventListener("change", _ => updateEqualsStratVisualisation());

const currentLanguageElement: HTMLInputElement = document.getElementById(
    "lang-select"
) as HTMLInputElement;

currentLanguageElement.addEventListener("change", async _ => await localizeAll());

initializeSettings().then(_ => {
    localizeAll();
});
