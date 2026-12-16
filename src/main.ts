import { parseEntireCalculation } from "./converter";
import { addLatexicusIndicators } from "./ui/ui";
import { Notification } from "./ui/notifications";
import { Modal } from "./ui/modal";

import { formatChangeNotes, t } from "./localization";
import Settings, { VERSION } from "./settingsStore";
import { logg } from "./loggy";

if (window) {
    (async () => {
        const settings = await Settings.getInstance();

        if (!(await settings.getSetting("hide-loaded"))) {
            new Notification(await t("notification_loaded"), 3000).show();
        }

        if ((await settings.getSetting("_acceptedPrivacy")) === undefined) {
            new Notification(await t("privacy_notice_notification"), 14000, "warn").show();
        }
        addLatexicusIndicators(await settings.getSetting("hide-green-dot"));

        if (
            (await settings.getSetting("_latestAckVersion")) !== VERSION &&
            !(await settings.getSetting("hide-patch-notes"))
        ) {
            const description = await formatChangeNotes(VERSION);
            if (!description) return;

            Modal.getInstance().show(await t("updated_h"), description, [
                {
                    callback: async () => {
                        await settings.setSetting("_latestAckVersion", VERSION);
                        Modal.getInstance().hide();
                    },
                    text: await t("updated_dismiss"),
                    style: "primary"
                },
                {
                    callback: async () => {
                        await settings.setSetting("hide-patch-notes", true);
                        await settings.setSetting("_latestAckVersion", VERSION);
                        Modal.getInstance().hide();
                    },
                    text: await t("update_ignore_button"),
                    style: "danger-text"
                }
            ]);
        }

        const showReportButton = () => {
            settings.getSetting("_acceptedPrivacy").then(accepted => {
                if (!accepted) return;

                setTimeout(() => {
                    document.getElementById("report-section")!.style.display = "flex";
                }, 250);
            });
        };

        addEventListener("paste", async e => {
            if (!e.clipboardData) {
                return;
            }

            let text = e.clipboardData.getData("text").replaceAll(" ", "");
            document.body.dataset.latexicusInput = text || "";

            try {
                const date = new Date();
                if (date.getDate() === 14 && date.getMonth() + 1 === 2 && false) {
                    new Notification(await t("valentines_notif"), 2000).show();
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
                    logg("info", `(Equals remove) Parts: ${JSON.stringify(parts)}`);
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

                showReportButton();

                if (/\\log\s?_[0-9]*/.test(text) && false) {
                    new Notification(await t("arbit_log_warn"), 9000, "warn").show();
                }

                if (/(sin|cos|tan)[0-9]+/.test(text) && false) {
                    new Notification(await t("notification_sincos_error"), 15000, "error").show();
                } else {
                    new Notification(await t("notification_converted"), 4000).show();
                }
            } catch (exception) {
                document.body.dataset.latexicusOutput = exception as string;
                logg("warn", `Exception while converting: ${exception as string}`);
                showReportButton();
                new Notification(exception as string, 15000, "error").show();
            }
        });
    })();
}
