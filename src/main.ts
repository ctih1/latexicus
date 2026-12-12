import { parseEntireCalculation } from "./converter";
import { addLatexicusIndicator, showNotification } from "./ui";

import { t } from "./localization";
import Settings from "./settingsStore";

if (window) {
    (async () => {
        const settings = await Settings.getInstance();

        if (!settings.getSetting("hide-loaded")) {
            showNotification(await t("notification_loaded"), 3000);
        }
        addLatexicusIndicator(await settings.getSetting("hide-green-dot"));

        addEventListener("paste", async e => {
            if (!e.clipboardData) {
                return;
            }

            let text = e.clipboardData.getData("text").replaceAll(" ", "");
            document.body.dataset.latexicusInput = text || "";

            try {
                const date = new Date();
                if (date.getDate() === 14 && date.getMonth() + 1 === 2) {
                    showNotification(await t("valentines_notif"), 2000);
                }
                document.getElementById("report-section")!.style.display = "none";

                e.preventDefault();

                if (!text.includes("\\") && !(await settings.getSetting("always-convert"))) {
                    document.execCommand("insertText", false, text);
                    return;
                }

                const equalsSplitStrat = await settings.getSetting("equals-strategy");

                if (text.includes("=")) {
                    const parts = text.split("=", 2);
                    console.log(parts);
                    if (equalsSplitStrat === "left") {
                        text = parts[0];
                    }
                    if (equalsSplitStrat === "right") {
                        text = parts[parts.length - 1];
                    }
                    if (equalsSplitStrat === "longer") {
                        let targetPart = parts[0];
                        for (const part of parts) {
                            if (part.length > targetPart.length) {
                                targetPart = part;
                            }
                        }
                        text = targetPart;
                    }
                }

                const convertedText = await parseEntireCalculation(text, {
                    stripLetters: await settings.getSetting("remove-characters"),
                    allowBSectionTools: await settings.getSetting("b-tools")
                });
                const mathInput = document.getElementsByTagName("input")[0];
                mathInput.focus();

                document.execCommand("insertText", false, convertedText);

                document.body.dataset.latexicusInput = text;
                document.body.dataset.latexicusOutput = convertedText;

                setTimeout(() => {
                    document.getElementById("report-section")!.style.display = "flex";
                }, 250);

                if (/(sin|cos|tan)[0-9]+/.test(text) && false) {
                    showNotification(await t("notification_sincos_error"), 15000, "error");
                } else {
                    showNotification(await t("notification_converted"), 4000);
                }
            } catch (exception) {
                document.body.dataset.latexicusOutput = exception as string;
                console.log("Handling exception!!");
                showNotification(exception as string, 15000, "error");

                setTimeout(() => {
                    document.getElementById("report-section")!.style.display = "flex";
                }, 250);
            }
        });
    })();
}
