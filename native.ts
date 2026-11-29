import { IpcMainInvokeEvent } from "electron";

// Ce fichier tourne dans le processus principal de Discord : il peut joindre Supabase,
// ce que la page de Discord (restrictions CSP) ne peut pas faire.
// La clé « publishable » est faite pour être publique : la sécurité vient des règles SQL (shift.sql).

const BASE = "https://wfvdgkiqqimjikfetfeb.supabase.co";
const KEY = "sb_publishable_GIcHUMoLxj2Uut19s8e9PQ_LCARa58O";

// Seules ces requêtes sont autorisées : lire les profils SHIFT et les badges officiels,
// appeler les fonctions SHIFT (publier / supprimer).
const ALLOWED = {
    GET: /^\/rest\/v1\/shift_(profiles|official_badges)\?[A-Za-z0-9_=,.()&%*-]*$/,
    POST: /^\/rest\/v1\/rpc\/shift_(upsert_profile_v2|upsert_profile|delete_profile)$/
} as const;

export async function supabase(
    _: IpcMainInvokeEvent,
    method: "GET" | "POST",
    path: string,
    body?: unknown
): Promise<{ ok: boolean; status: number; data: any; }> {
    const rule = ALLOWED[method];
    if (!rule || typeof path !== "string" || !rule.test(path)) {
        return { ok: false, status: 0, data: "Requête refusée par SHIFT" };
    }

    try {
        const res = await fetch(BASE + path, {
            method,
            headers: {
                apikey: KEY,
                "Content-Type": "application/json",
                Accept: "application/json"
            },
            body: body === undefined ? undefined : JSON.stringify(body)
        });

        const text = await res.text();
        let data: any = text;
        try {
            data = text ? JSON.parse(text) : null;
        } catch { /* réponse non JSON : on garde le texte */ }

        return { ok: res.ok, status: res.status, data };
    } catch (e) {
        return { ok: false, status: 0, data: String(e) };
    }
}
