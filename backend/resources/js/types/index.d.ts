export interface User {
    id: number;
    name: string;
    email: string;
    email_verified_at?: string;
    phone?: string | null;
    role?: string;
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

export type PageProps<
    T extends Record<string, unknown> = Record<string, unknown>,
> = T & {
    auth: {
        user: User;
    };
    gym?: GymProfile | null;
    flash?: FlashMessages;
};
