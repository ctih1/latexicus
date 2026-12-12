import { localizeAll } from "./localization";
import { logg } from "./loggy";
import Settings, { DefaultValues, SettingsTypes } from "./settingsStore";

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
