import { addProfileBadge, BadgePosition, removeProfileBadge } from "@api/Badges";
import type { ProfileBadge } from "@api/Badges";
import { definePluginSettings } from "@api/Settings";
import { ModalContent, ModalRoot, ModalSize, openModal } from "@utils/modal";
import definePlugin, { OptionType } from "@utils/types";
import { React, UserStore, useRef, useState } from "@webpack/common";

// ========================================
// CONSTANTES & TYPES
// ========================================

const GITHUB_URL = "https://github.com/q6fwh/shift";
const BADGE_LABEL = "SHIFT";   // remplace le texte « Vencord » dans la fenêtre de détail
const IMAGE_SIZE = 128;

type RarityKey = "COMMON" | "RARE" | "EPIC" | "MYTHIC";

// "value" = valeur attendue par Vencord (BadgeRarity : 1, 2, 3 et 5)
const RARITIES: Record<RarityKey, { value: number; label: string; color: string; }> = {
    COMMON: { value: 1, label: "Commun", color: "#80848e" },
    RARE: { value: 2, label: "Rare", color: "#3b82f6" },
    EPIC: { value: 3, label: "Épique", color: "#a855f7" },
    MYTHIC: { value: 5, label: "Mythique", color: "#f59e0b" }
};
const RARITY_KEYS = Object.keys(RARITIES) as RarityKey[];

function isRarity(v: unknown): v is RarityKey {
    return typeof v === "string" && v in RARITIES;
}

interface StoredBadge {
    id: string;
    name: string;
    description: string;
    link: string;
    enabled: boolean;
    rarity: RarityKey;
    image: string; // data URL PNG carrée
}

type BadgeData = Omit<StoredBadge, "id">;

// ========================================
// BADGES OFFERTS (visibles par tous ceux qui ont le plugin)
// ========================================
// Ajoute ici un objet pour offrir un badge à une ou plusieurs personnes.
// - users   : IDs Discord des personnes qui reçoivent le badge
// - emojiId : ID d'un emoji Discord utilisé comme image
//             (clic droit sur l'emoji -> Copier le lien -> le nombre avant ".webp")

interface CommunityBadge {
    id: string;
    name: string;
    description: string;
    rarity: RarityKey;
    emojiId: string;
    link?: string;
    users: string[];
}

const COMMUNITY_BADGES: CommunityBadge[] = [
    // {
    //     id: "fondateur",
    //     name: "Fondateur SHIFT",
    //     description: "A lancé le projet SHIFT",
    //     rarity: "MYTHIC",
    //     emojiId: "123456789012345678",
    //     link: "https://github.com/q6fwh/shift",
    //     users: ["123456789012345678"]
    // }
];

function communityImage(c: CommunityBadge): string | null {
    return /^\d{5,25}$/.test(c.emojiId)
        ? `https://cdn.discordapp.com/emojis/${c.emojiId}.webp?size=128`
        : null;
}

// ========================================
// RÉGLAGES
// ========================================

const settings = definePluginSettings({
    library: {
        type: OptionType.CUSTOM,
        default: [] as StoredBadge[]
    },
    manage: {
        type: OptionType.COMPONENT,
        component: () => <SettingsPanel />
    }
});

/** Ne garde que les badges valides : évite tout crash sur des données abîmées. */
function sanitize(raw: unknown): StoredBadge[] {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter(b =>
            b
            && typeof b.id === "string"
            && typeof b.name === "string"
            && typeof b.image === "string"
            && b.image.startsWith("data:image/")
        )
        .map(b => ({
            id: b.id,
            name: b.name,
            description: typeof b.description === "string" ? b.description : "",
            link: typeof b.link === "string" ? b.link : "",
            enabled: b.enabled !== false,
            rarity: isRarity(b.rarity) ? b.rarity : "COMMON",
            image: b.image
        }));
}

// ========================================
// OUTILS
// ========================================

function isSafeLink(link: string) {
    return /^https?:\/\//i.test(link.trim());
}

function openExternal(url: string) {
    try {
        VencordNative.native.openExternal(url);
    } catch {
        window.open(url, "_blank", "noopener,noreferrer");
    }
}

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

function readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

/** Recadre l'image en carré (centre) et la réduit. */
async function makeBadgeImage(file: File): Promise<string> {
    if (!file.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image");
    const img = await loadImage(await readFile(file));
    const canvas = document.createElement("canvas");
    canvas.width = IMAGE_SIZE;
    canvas.height = IMAGE_SIZE;
    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;
    canvas.getContext("2d")!.drawImage(img, sx, sy, side, side, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
    return canvas.toDataURL("image/png");
}

// ========================================
// BADGES SUR LES PROFILS
// ========================================

interface BadgeFields {
    key: string;
    name: string;
    description: string;
    rarity: RarityKey;
    image: string;
    link?: string;
}

function buildBadge(f: BadgeFields): ProfileBadge {
    const badge = {
        id: f.key,                                  // OBLIGATOIRE : Discord l'exige
        name: f.name,                               // titre dans la fenêtre de détail
        description: f.description || f.name,       // infobulle au survol
        detail: f.description || f.name,            // carte de description de la fenêtre de détail
        infoLabel: BADGE_LABEL,                     // texte à côté de « Unlocked »
        rarity: RARITIES[f.rarity].value,           // rareté
        iconSrc: f.image,
        position: BadgePosition.END
    } as ProfileBadge;
    if (f.link && isSafeLink(f.link)) badge.link = f.link.trim();
    return badge;
}

function badgesFor(userId: string): ProfileBadge[] {
    const result: ProfileBadge[] = [];

    // Tes badges personnels : visibles uniquement sur ton profil.
    const me = UserStore.getCurrentUser()?.id;
    if (me && userId === me) {
        for (const b of sanitize(settings.store.library)) {
            if (!b.enabled) continue;
            result.push(buildBadge({
                key: `shift_my_${b.id}`,
                name: b.name,
                description: b.description,
                rarity: b.rarity,
                image: b.image,
                link: b.link
            }));
        }
    }

    // Badges offerts : visibles par tous ceux qui ont le plugin.
    for (const c of COMMUNITY_BADGES) {
        if (!c.users.includes(userId)) continue;
        const image = communityImage(c);
        if (!image) continue;
        result.push(buildBadge({
            key: `shift_com_${c.id}`,
            name: c.name,
            description: c.description,
            rarity: c.rarity,
            image,
            link: c.link
        }));
    }

    return result;
}

// Un seul badge « conteneur » : Vencord lui demande les vrais badges via getBadges.
const shiftBadge = {
    id: "shift_badges",
    position: BadgePosition.END,
    getBadges: ({ userId }: { userId: string; }) => {
        try {
            return badgesFor(userId);
        } catch (e) {
            console.error("[SHIFT] Erreur pendant la création des badges", e);
            return [];
        }
    }
} as unknown as ProfileBadge;

// ========================================
// STYLES (suivent le thème Discord actif)
// ========================================

const CSS = `
.shift-root {
    --shift-card: var(--background-base-low, var(--background-secondary));
    --shift-input: var(--background-base-lowest, var(--background-tertiary));
    --shift-border: var(--border-subtle, var(--background-modifier-accent));
    --shift-text: var(--text-default, var(--text-normal));
    --shift-muted: var(--text-muted);
    --shift-head: var(--header-primary);
    --shift-brand: var(--brand-500, #5865f2);
    --shift-danger: var(--status-danger, #da373c);
    color: var(--shift-text);
    font-size: 14px;
}
.shift-root * { box-sizing: border-box; }

@keyframes shift-fade {
    from { opacity: 0; transform: translateY(4px); }
    to { opacity: 1; transform: none; }
}
.shift-anim { animation: shift-fade .18s ease; }

.shift-label {
    display: flex;
    justify-content: space-between;
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: .04em;
    text-transform: uppercase;
    color: var(--shift-muted);
}
.shift-field { margin-bottom: 16px; }
.shift-hint { margin-top: 6px; font-size: 12px; color: var(--shift-muted); }
.shift-error { margin-top: 6px; font-size: 12px; color: var(--text-danger, #fa777c); }

.shift-input {
    width: 100%;
    padding: 11px 14px;
    border-radius: 10px;
    border: 1px solid var(--shift-border);
    background: var(--shift-input);
    color: var(--shift-text);
    font-size: 14px;
    outline: none;
    transition: border-color .15s, box-shadow .15s;
}
.shift-input::placeholder { color: var(--shift-muted); opacity: .8; }
.shift-input:focus {
    border-color: var(--shift-brand);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--shift-brand) 25%, transparent);
}
.shift-input.invalid { border-color: var(--shift-danger); }

.shift-btn {
    padding: 10px 18px;
    border: none;
    border-radius: 10px;
    background: var(--shift-brand);
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: filter .15s, transform .1s, opacity .15s;
}
.shift-btn:hover:not(:disabled) { filter: brightness(1.1); }
.shift-btn:active:not(:disabled) { transform: scale(.98); }
.shift-btn:disabled { opacity: .45; cursor: not-allowed; }
.shift-btn.ghost {
    background: var(--background-modifier-hover, rgba(127,127,127,.15));
    color: var(--shift-text);
}
.shift-btn.danger { background: var(--shift-danger); }

.shift-icon-btn {
    width: 34px;
    height: 34px;
    border: none;
    border-radius: 10px;
    background: transparent;
    color: var(--shift-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background .15s, color .15s;
}
.shift-icon-btn:hover {
    background: var(--background-modifier-hover, rgba(127,127,127,.15));
    color: var(--shift-head);
}

.shift-dot {
    width: 14px;
    height: 14px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: #ff5f57;
    color: transparent;
    font-size: 11px;
    font-weight: 900;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: filter .15s;
}
.shift-dot:hover { color: #4d0000; filter: brightness(1.05); }

.shift-tile {
    width: 54px;
    height: 54px;
    border-radius: 14px;
    border: 2px solid transparent;
    background: var(--shift-input);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: transform .15s, border-color .15s, box-shadow .15s;
}
.shift-tile:hover { transform: translateY(-2px); }
.shift-tile img { width: 34px; height: 34px; border-radius: 6px; object-fit: cover; }
.shift-tile.active {
    border-color: var(--shift-brand);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--shift-brand) 22%, transparent);
}
.shift-tile.off img { opacity: .35; filter: grayscale(1); }
.shift-tile.over { border-color: var(--shift-brand); border-style: dashed; }
.shift-tile.add {
    border: 2px dashed var(--shift-border);
    background: transparent;
    color: var(--shift-muted);
    font-size: 26px;
}
.shift-tile.add.active { color: var(--shift-brand); }

.shift-card {
    padding: 16px;
    border-radius: 14px;
    border: 1px solid var(--shift-border);
    background: var(--shift-card);
}
.shift-mock {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--shift-input);
}
.shift-avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--shift-brand); }

.shift-drop {
    padding: 18px;
    border: 2px dashed var(--shift-border);
    border-radius: 12px;
    text-align: center;
    color: var(--shift-muted);
    cursor: pointer;
    transition: border-color .15s, background .15s, color .15s;
}
.shift-drop:hover, .shift-drop.over {
    border-color: var(--shift-brand);
    color: var(--shift-head);
    background: color-mix(in srgb, var(--shift-brand) 8%, transparent);
}

.shift-switch {
    position: relative;
    flex-shrink: 0;
    width: 44px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 12px;
    background: var(--interactive-muted, #4e5058);
    cursor: pointer;
    transition: background .15s;
}
.shift-switch::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    transition: transform .15s;
}
.shift-switch.on { background: var(--shift-brand); }
.shift-switch.on::after { transform: translateX(20px); }

.shift-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.shift-chip {
    padding: 7px 14px;
    border-radius: 999px;
    border: 1.5px solid var(--shift-border);
    background: transparent;
    color: var(--shift-muted);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: all .15s;
}
.shift-chip:hover { color: var(--shift-head); }
.shift-chip.on {
    color: var(--c);
    border-color: var(--c);
    background: color-mix(in srgb, var(--c) 14%, transparent);
}
.shift-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 9px;
    border-radius: 999px;
    border: 1px solid var(--c);
    color: var(--c);
    background: color-mix(in srgb, var(--c) 14%, transparent);
    font-size: 11px;
    font-weight: 800;
    letter-spacing: .04em;
    text-transform: uppercase;
}
`;

function Styles() {
    return <style>{CSS}</style>;
}

// ========================================
// PETITS COMPOSANTS
// ========================================

function GithubIcon() {
    return (
        <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
        </svg>
    );
}

function GithubButton() {
    return (
        <button
            className="shift-icon-btn"
            title="Code source sur GitHub"
            aria-label="Code source sur GitHub"
            onClick={() => openExternal(GITHUB_URL)}
        >
            <GithubIcon />
        </button>
    );
}

function Field({ label, value, onChange, placeholder, maxLength, error, hint }: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    maxLength?: number;
    error?: string;
    hint?: string;
}) {
    return (
        <div className="shift-field">
            <div className="shift-label">
                <span>{label}</span>
                {maxLength ? <span>{value.length}/{maxLength}</span> : null}
            </div>
            <input
                className={"shift-input" + (error ? " invalid" : "")}
                type="text"
                value={value}
                placeholder={placeholder}
                maxLength={maxLength}
                onChange={e => onChange(e.target.value)}
            />
            {error
                ? <div className="shift-error">{error}</div>
                : hint
                    ? <div className="shift-hint">{hint}</div>
                    : null}
        </div>
    );
}

function RarityPill({ rarity }: { rarity: RarityKey; }) {
    if (rarity === "COMMON") return null;
    return (
        <span className="shift-pill" style={{ "--c": RARITIES[rarity].color } as React.CSSProperties}>
            ★ {RARITIES[rarity].label}
        </span>
    );
}

// ========================================
// ÉDITEUR (colonne de droite)
// ========================================

function EditorPanel({ badge, onSubmit, onDelete, onDuplicate }: {
    badge: StoredBadge | null;
    onSubmit: (data: BadgeData) => void;
    onDelete?: () => void;
    onDuplicate?: () => void;
}) {
    const [name, setName] = useState(badge?.name ?? "");
    const [description, setDescription] = useState(badge?.description ?? "");
    const [link, setLink] = useState(badge?.link ?? "");
    const [enabled, setEnabled] = useState(badge?.enabled ?? true);
    const [rarity, setRarity] = useState<RarityKey>(badge?.rarity ?? "COMMON");
    const [image, setImage] = useState(badge?.image ?? "");
    const [dragOver, setDragOver] = useState(false);
    const [saved, setSaved] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    const linkInvalid = link.trim() !== "" && !isSafeLink(link);
    const dirty = !badge
        || name !== badge.name
        || description !== badge.description
        || link !== badge.link
        || enabled !== badge.enabled
        || rarity !== badge.rarity
        || image !== badge.image;
    const canSubmit = !!image && !!name.trim() && !linkInvalid && dirty;

    async function importFile(file?: File | null) {
        if (!file) return;
        try {
            setImage(await makeBadgeImage(file));
        } catch (err) {
            console.error("[SHIFT] Import d'image impossible", err);
        }
    }

    function submit() {
        if (!canSubmit) return;
        onSubmit({
            name: name.trim(),
            description: description.trim(),
            link: link.trim(),
            enabled,
            rarity,
            image
        });
        if (badge) {
            setSaved(true);
            setTimeout(() => setSaved(false), 1800);
        }
    }

    function askDelete() {
        if (!confirmDelete) {
            setConfirmDelete(true);
            setTimeout(() => setConfirmDelete(false), 3000);
            return;
        }
        onDelete?.();
    }

    return (
        <div className="shift-anim" style={{ minWidth: 0 }}>
            {/* Aperçu en direct */}
            <div className="shift-card" style={{ marginBottom: 20 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <div
                        style={{
                            width: 72,
                            height: 72,
                            flexShrink: 0,
                            borderRadius: 16,
                            overflow: "hidden",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: "var(--shift-input)",
                            border: "1px solid var(--shift-border)"
                        }}
                    >
                        {image
                            ? <img src={image} width={72} height={72} style={{ objectFit: "cover" }} />
                            : <span style={{ fontSize: 30, color: "var(--shift-muted)" }}>?</span>}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                            style={{
                                color: "var(--shift-head)",
                                fontWeight: 700,
                                fontSize: 18,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap"
                            }}
                        >
                            {name.trim() || "Nouveau badge"}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "4px 0", flexWrap: "wrap" }}>
                            <span style={{ color: "var(--shift-muted)", fontSize: 13 }}>
                                {BADGE_LABEL} • Débloqué
                            </span>
                            <RarityPill rarity={rarity} />
                        </div>
                        <div style={{ color: "var(--shift-muted)", fontSize: 13 }}>
                            {description.trim() || "Aucune description"}
                        </div>
                    </div>
                </div>

                <div className="shift-label" style={{ margin: "16px 0 8px" }}>
                    <span>Aperçu sur ton profil</span>
                </div>
                <div className="shift-mock">
                    <div className="shift-avatar" />
                    <span style={{ fontWeight: 600, color: "var(--shift-head)" }}>Toi</span>
                    {image && (
                        <img src={image} width={22} height={22} style={{ borderRadius: 4, objectFit: "cover" }} />
                    )}
                </div>
            </div>

            <Field label="Nom" value={name} onChange={setName} placeholder="Mon super badge" maxLength={40} />
            <Field
                label="Description (au survol)"
                value={description}
                onChange={setDescription}
                placeholder="Badge créé avec SHIFT"
                maxLength={100}
            />
            <Field
                label="Lien cliquable (optionnel)"
                value={link}
                onChange={setLink}
                placeholder="https://exemple.com"
                error={linkInvalid ? "Le lien doit commencer par http:// ou https://" : undefined}
            />

            {/* Rareté */}
            <div className="shift-field">
                <div className="shift-label"><span>Rareté</span></div>
                <div className="shift-chips">
                    {RARITY_KEYS.map(k => (
                        <button
                            key={k}
                            type="button"
                            className={"shift-chip" + (rarity === k ? " on" : "")}
                            style={{ "--c": RARITIES[k].color } as React.CSSProperties}
                            onClick={() => setRarity(k)}
                        >
                            {k !== "COMMON" ? "★ " : ""}{RARITIES[k].label}
                        </button>
                    ))}
                </div>
                <div className="shift-hint">
                    Affichée dans la fenêtre de détail du badge. « Commun » n'affiche aucune étiquette.
                </div>
            </div>

            {/* Icône */}
            <div className="shift-field">
                <div className="shift-label"><span>Icône</span></div>
                <div
                    className={"shift-drop" + (dragOver ? " over" : "")}
                    onClick={() => fileRef.current?.click()}
                    onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={e => {
                        e.preventDefault();
                        setDragOver(false);
                        importFile(e.dataTransfer.files?.[0]);
                    }}
                >
                    {image ? "Clique ou dépose une image pour la remplacer" : "Clique ou dépose une image ici"}
                    <div className="shift-hint">
                        PNG, JPG, WebP ou GIF (première image). Recadrée automatiquement en carré.
                    </div>
                </div>
                <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp"
                    style={{ display: "none" }}
                    onChange={e => {
                        importFile(e.target.files?.[0]);
                        e.target.value = "";
                    }}
                />
            </div>

            {/* Actif / inactif */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 22 }}>
                <div>
                    <div style={{ fontWeight: 600, color: "var(--shift-head)" }}>Badge actif</div>
                    <div className="shift-hint" style={{ marginTop: 2 }}>
                        Désactivé, il reste enregistré mais n'apparaît plus sur ton profil.
                    </div>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    className={"shift-switch" + (enabled ? " on" : "")}
                    onClick={() => setEnabled(!enabled)}
                />
            </div>

            {/* Actions */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <button className="shift-btn" disabled={!canSubmit} onClick={submit}>
                    {badge ? "Enregistrer" : "Ajouter le badge"}
                </button>
                {badge && onDuplicate && (
                    <button className="shift-btn ghost" onClick={onDuplicate}>Dupliquer</button>
                )}
                {badge && onDelete && (
                    <button className="shift-btn danger" onClick={askDelete}>
                        {confirmDelete ? "Confirmer ?" : "Supprimer"}
                    </button>
                )}
                {saved && (
                    <span className="shift-anim" style={{ color: "var(--text-positive, #23a55a)", fontWeight: 600 }}>
                        Enregistré ✓
                    </span>
                )}
            </div>
        </div>
    );
}

// ========================================
// FENÊTRE « MES BADGES »
// ========================================

function BadgeManager({ onClose }: { onClose: () => void; }) {
    const badges = sanitize(settings.use(["library"]).library);
    const [selectedId, setSelectedId] = useState<string>(badges[0]?.id ?? "new");
    const [dragId, setDragId] = useState<string | null>(null);
    const [overId, setOverId] = useState<string | null>(null);

    const selected = badges.find(b => b.id === selectedId) ?? null;

    function commit(next: StoredBadge[]) {
        settings.store.library = next;
    }

    function addBadge(data: BadgeData) {
        const created: StoredBadge = { id: Date.now().toString(36), ...data };
        commit([...badges, created]);
        setSelectedId(created.id);
    }

    function updateBadge(id: string, data: BadgeData) {
        commit(badges.map(b => (b.id === id ? { id, ...data } : b)));
    }

    function deleteBadge(id: string) {
        const next = badges.filter(b => b.id !== id);
        commit(next);
        setSelectedId(next[0]?.id ?? "new");
    }

    function duplicateBadge(b: StoredBadge) {
        const copy: StoredBadge = { ...b, id: Date.now().toString(36), name: `${b.name} (copie)`.slice(0, 40) };
        commit([...badges, copy]);
        setSelectedId(copy.id);
    }

    function dropOn(targetId: string) {
        const from = badges.findIndex(b => b.id === dragId);
        const to = badges.findIndex(b => b.id === targetId);
        setDragId(null);
        setOverId(null);
        if (from < 0 || to < 0 || from === to) return;
        const next = [...badges];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        commit(next);
    }

    return (
        <div className="shift-root" style={{ minHeight: 600, display: "flex", flexDirection: "column" }}>
            <Styles />

            {/* Barre de fenêtre façon macOS */}
            <div style={{ display: "flex", alignItems: "center", padding: "14px 0 20px" }}>
                <div style={{ width: 44 }}>
                    <button className="shift-dot" aria-label="Fermer" title="Fermer" onClick={onClose}>×</button>
                </div>
                <div style={{ flex: 1, textAlign: "center", color: "var(--shift-muted)", fontWeight: 600 }}>
                    SHIFT
                </div>
                <div style={{ width: 44, display: "flex", justifyContent: "flex-end" }}>
                    <GithubButton />
                </div>
            </div>

            <div style={{ display: "flex", gap: 32, flex: 1, paddingBottom: 20 }}>
                {/* Colonne de gauche */}
                <div style={{ width: 250, flexShrink: 0, display: "flex", flexDirection: "column" }}>
                    <h2 style={{ margin: 0, fontSize: 22, color: "var(--shift-head)" }}>Mes badges</h2>
                    <p className="shift-hint" style={{ margin: "6px 0 18px", fontSize: 13 }}>
                        Glisse-dépose pour réorganiser, ou sélectionne un badge pour le modifier.
                    </p>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                        {badges.map(b => (
                            <div
                                key={b.id}
                                draggable
                                title={b.name}
                                className={
                                    "shift-tile"
                                    + (b.id === selectedId ? " active" : "")
                                    + (b.enabled ? "" : " off")
                                    + (b.id === overId && dragId !== b.id ? " over" : "")
                                }
                                onClick={() => setSelectedId(b.id)}
                                onDragStart={() => setDragId(b.id)}
                                onDragOver={e => { e.preventDefault(); setOverId(b.id); }}
                                onDragLeave={() => setOverId(null)}
                                onDrop={() => dropOn(b.id)}
                                onDragEnd={() => { setDragId(null); setOverId(null); }}
                            >
                                <img src={b.image} draggable={false} />
                            </div>
                        ))}

                        <div
                            title="Nouveau badge"
                            className={"shift-tile add" + (selectedId === "new" ? " active" : "")}
                            onClick={() => setSelectedId("new")}
                        >
                            +
                        </div>
                    </div>

                    {badges.length === 0 && (
                        <p className="shift-hint" style={{ marginTop: 16 }}>
                            Aucun badge pour l'instant. Crée le premier avec le bouton +.
                        </p>
                    )}

                    <div style={{ flex: 1 }} />
                    <p className="shift-hint" style={{ margin: "24px 0 0" }}>
                        Tes badges ne sont visibles que par toi, sur ce client.
                    </p>
                </div>

                {/* Colonne de droite */}
                <div style={{ flex: 1, minWidth: 0 }}>
                    <EditorPanel
                        key={selected ? selected.id : "new"}
                        badge={selected}
                        onSubmit={data => (selected ? updateBadge(selected.id, data) : addBadge(data))}
                        onDelete={selected ? () => deleteBadge(selected.id) : undefined}
                        onDuplicate={selected ? () => duplicateBadge(selected) : undefined}
                    />
                </div>
            </div>
        </div>
    );
}

function openManager() {
    openModal(props => (
        <ModalRoot {...props} size={ModalSize.LARGE}>
            <ModalContent>
                <BadgeManager onClose={props.onClose} />
            </ModalContent>
        </ModalRoot>
    ));
}

// ========================================
// RÉGLAGES DU PLUGIN (engrenage)
// ========================================

function SettingsPanel() {
    const badges = sanitize(settings.use(["library"]).library);
    return (
        <div className="shift-root">
            <Styles />
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <button className="shift-btn" onClick={openManager}>Gérer mes badges</button>
                <GithubButton />
                <span className="shift-hint" style={{ margin: 0 }}>
                    {badges.filter(b => b.enabled).length} actif(s) sur {badges.length}
                </span>
            </div>
        </div>
    );
}

// ========================================
// PLUGIN
// ========================================

export default definePlugin({
    name: "SHIFT",
    description: "Crée tes propres badges de profil (image, rareté, description, lien), côté client.",
    authors: [{ name: "SHIFT", id: 0n }],
    dependencies: ["BadgeAPI"],
    settings,

    start() {
        addProfileBadge(shiftBadge);
    },

    stop() {
        removeProfileBadge(shiftBadge);
    }
});