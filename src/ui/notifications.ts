import { randomString } from "../settingsStore";
import { t } from "../localization";
import { logg } from "../loggy";

try {
    window;
    var isBrowser = true;
} catch (e) {
    var isBrowser = false;
}

export type NotificationType = "info" | "error" | "warn";

class NotificationBox {
    private static instance: NotificationBox;
    private notificationBox: HTMLDivElement;
    private notificationClear: HTMLButtonElement;
    private notifications: [HTMLElement, number][];

    constructor() {
        logg("info", "Creating notification box");
        this.notifications = [];

        this.notificationBox = document.createElement("div");
        this.notificationBox.id = "notif-box";
        this.notificationBox.style =
            "position: fixed;top: 0px; right: 0px; z-index: 69; padding: 4px; max-width: 480px;";
        this.notificationBox.className = "rounded-sm bg-white";
        window.document.body.appendChild(this.notificationBox);

        this.notificationClear = document.createElement("button");
        this.notificationClear.style = "width: 100%; margin-top: 12px";
        this.notificationClear.className =
            "key rounded-sm border border-blue text-xl transition-all duration-75 scale-100 active:scale-97 bg-red text-white border-none";
        this.notificationClear.onclick = _ => this.clear();
        t("notifications_clear_all").then(text => {
            this.notificationClear.innerHTML = text;
        });
        this.notificationBox.appendChild(this.notificationClear);
    }

    public static getInstance(): NotificationBox {
        if (!NotificationBox.instance) {
            NotificationBox.instance = new NotificationBox();
        }

        return NotificationBox.instance;
    }

    public updateButtonVisibility() {
        console.log(this.notifications);
        if (this.notifications.length >= 1) {
            this.notificationClear.style.display = "block";
        } else {
            this.notificationClear.style.display = "none";
        }
    }

    public addNotification(notification: HTMLElement, timeoutMs: number) {
        const timeout = setTimeout(() => {
            this.notifications = this.notifications.filter(el => el[0].id !== notification.id);
            notification.remove();
            this.updateButtonVisibility();
        }, timeoutMs) as unknown as number;

        this.notifications.push([notification, timeout]);
        this.notificationBox.prepend(notification);

        this.updateButtonVisibility();
    }

    public removeNotification(id: string) {
        const [element, timeout] = this.notifications.filter(el => el[0].id === id)[0];
        element.remove();
        clearTimeout(timeout);
    }

    public clear() {
        for (const notification of this.notifications) {
            console.log(notification);
            notification[0].remove();
            clearTimeout(notification[1]);
        }
        this.notifications = [];

        this.updateButtonVisibility();
    }
}

export class Notification {
    private id: string;
    private text: string;
    private timeoutMs: number;
    private type: NotificationType;

    constructor(text: string, timeoutMs: number, type: "info" | "error" | "warn" = "info") {
        this.text = text;
        this.timeoutMs = timeoutMs;
        this.type = type;

        this.id = randomString(8);
    }

    private createNotificationElement(): HTMLElement | undefined {
        if (!isBrowser) return;

        const notificationBox = NotificationBox.getInstance();

        const logElement: HTMLParagraphElement = document.createElement("p");
        logElement.className = "text-xl";
        logElement.classList.add("notification-element");
        const notifId: string = randomString(8);

        logElement.innerText = this.text;

        if (this.type === "error") {
            logElement.innerText = "⚠︎:" + this.text;
            logElement.style.color = "#fc2828";
        }

        logElement.id = `notification-${notifId}`;
        notificationBox.addNotification(logElement, this.timeoutMs);
    }

    public show(): Notification {
        this.createNotificationElement();
        return this;
    }

    public destroy(): void {
        try {
            document.getElementById(`notification-${this.id}`)!.remove();
        } catch (err) {
            console.warn("Failed to delete notification");
        }
    }
}
