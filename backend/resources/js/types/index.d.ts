export interface User {
    id: number;
    name: string;
    email: string;
    email_verified_at?: string;
    phone?: string | null;
    avatar_path?: string | null;
    avatar_url?: string | null;
    role?: string;
    roles?: string[];
    extra_roles?: string[] | null;
    status?: string;
    member_id?: number | null;
}

export interface GymProfile {
    name: string;
    logo_path?: string | null;
    currency: string;
    timezone: string;
    invoice_prefix: string;
    receipt_prefix: string;
    member_prefix: string;
    whatsapp_number?: string | null;
}

export interface FlashMessages {
    success?: string | null;
    error?: string | null;
}

export interface AppNotification {
    icon: string;
    label: string;
    detail: string;
    href: string;
    tone: 'amber' | 'red' | 'violet' | string;
}

export type PageProps<
    T extends Record<string, unknown> = Record<string, unknown>,
> = T & {
    auth: {
        user: User;
    };
    gym?: GymProfile | null;
    flash?: FlashMessages;
    notifications?: AppNotification[];
};
