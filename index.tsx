import { addProfileBadge, BadgePosition, removeProfileBadge } from "@api/Badges";
import type { ProfileBadge } from "@api/Badges";
import { definePluginSettings } from "@api/Settings";
import { ModalRoot, ModalSize, openModal } from "@utils/modal";
import definePlugin, { OptionType } from "@utils/types";
import { FluxDispatcher, GuildRoleStore, GuildStore, IconUtils, React, UserProfileStore, UserStore, useEffect, useRef, useState } from "@webpack/common";

// ========================================
// CONSTANTES & TYPES
// ========================================

const GITHUB_URL = "https://github.com/q6fwh/shift";
const VERSION = "0.5.2";
const BADGE_LABEL = "SHIFT";   // remplace le texte « Vencord » dans la fenêtre de détail
const IMAGE_SIZE = 128;
const BANNER_W = 510;          // ratio 17:6, comme les bannières Discord
const BANNER_H = 180;
const LINK_DISCLAIMER = "SHIFT n'est pas responsable des conséquences liées à l'ouverture des liens externes.";

const BOOST_FEATURES = [
    "ANIMATED_ICON",
    "BANNER",
    "INVITE_SPLASH",
    "ROLE_ICONS",
    "ANIMATED_BANNER",
    "VANITY_URL",
    "MORE_EMOJI",
    "MORE_STICKERS",
    "ENHANCED_ROLE_COLORS",
    "GUILD_TAGS",
    "VIP_REGIONS"
] as const;

const BOOST_PERKS = [
    "Niveau 3 & Audio 384 kbps / Stream 1080p 60fps",
    "Rôles dégradés & style holographique",
    "Tag de serveur personnalisé (4 car.)",
    "Bannière & Icône de serveur animées (GIF)",
    "Icônes de rôles & Écran d'invitation",
    "Emotes & Stickers maximum"
];

// Couleurs officielles du style Holographique de Discord
const HOLO_COLORS = {
    primary: 11127295,   // #a9c9ff
    secondary: 16759788, // #ffbbec
    tertiary: 16761760,  // #ffc3a0
    primaryHex: "#a9c9ff",
    secondaryHex: "#ffbbec",
    tertiaryHex: "#ffc3a0"
};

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

const SHIFT_LOGO = "data:image/jpeg;base64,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";

type EffectKey = "solid" | "gradient" | "neon" | "toon" | "pop" | "gummy" | "prism";

// Effets de « Display Name Styles » : id = effect_id réel de Discord,
// colors = nombre de couleurs que l'utilisateur choisit pour cet effet.
const NAME_EFFECTS: Record<EffectKey, { id: number; label: string; colors: number; }> = {
    solid: { id: 1, label: "Uni", colors: 1 },
    gradient: { id: 2, label: "Dégradé", colors: 2 },
    neon: { id: 3, label: "Néon", colors: 1 },
    toon: { id: 4, label: "Toon", colors: 1 },
    pop: { id: 5, label: "Pop", colors: 1 },
    gummy: { id: 8, label: "Gummy", colors: 1 },
    prism: { id: 7, label: "Prism", colors: 5 }
};
const EFFECT_KEYS = Object.keys(NAME_EFFECTS) as EffectKey[];
const isEffect = (v: unknown): v is EffectKey => typeof v === "string" && v in NAME_EFFECTS;

// Polices de « Display Name Styles » : id = font_id réel de Discord (11 = gg sans, la police par défaut).
// "css" ne sert qu'à l'aperçu : Discord affiche ses propres polices en vrai.
const NAME_FONTS = [
    { id: 11, label: "gg sans", css: "inherit" },
    { id: 12, label: "Tempo", css: "'Zilla Slab', serif" },
    { id: 3, label: "Sakura", css: "'Cherry Bomb One', cursive" },
    { id: 4, label: "Jellybean", css: "'Chicle', cursive" },
    { id: 6, label: "Modern", css: "'MuseoModerno', sans-serif" },
    { id: 7, label: "Medieval", css: "'Cinzel', serif" },
    { id: 8, label: "8Bit", css: "'Pixelify Sans', monospace" },
    { id: 10, label: "Vampyre", css: "'UnifrakturCook', serif" },
    { id: 13, label: "Monkey Bars", css: "'Playpen Sans', cursive" },
    { id: 14, label: "Mainframe", css: "'Orbitron', sans-serif" },
    { id: 15, label: "Headbang", css: "'New Rocker', cursive" },
    { id: 16, label: "Journal", css: "'Kalam', cursive" }
];
const isFontId = (v: unknown): v is number => typeof v === "number" && NAME_FONTS.some(f => f.id === v);

// Couleurs prédéfinies (pseudo et thème de profil)
const COLOR_PRESETS = [
    "#f23f43", "#f0722f", "#f0b232", "#dbe23b", "#23a55a", "#1abc9c", "#3ba5f2",
    "#5865f2", "#9b59b6", "#e056ac", "#ff73fa", "#ffffff", "#99aab5", "#1e1f22"
];

interface SharedBadge {
    id: string;
    name: string;
    description: string;
    rarity: RarityKey;
    image: string;
    link: string;
}

// ========================================
// BADGES OFFICIELS (attribués par le serveur, jamais par le code)
// ========================================
interface OfficialBadge {
    name: string;
    description: string;
    rarity: RarityKey;
    infoLabel: string;
    image: string;
    link?: string;
}

const CREATOR_ICON = "data:image/png;base64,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";

// ========================================
// BADGES OFFERTS (visibles par tous ceux qui ont le plugin)
// ========================================
// users = IDs Discord ; emojiId = ID d'un emoji Discord utilisé comme image
// (clic droit sur l'emoji -> Copier le lien -> le nombre avant ".webp")
interface CommunityBadge {
    id: string;
    name: string;
    description: string;
    rarity: RarityKey;
    emojiId: string;
    link?: string;
    users: string[];
}

const COMMUNITY_BADGES: CommunityBadge[] = [];

function communityImage(c: CommunityBadge): string | null {
    return /^\d{5,25}$/.test(c.emojiId)
        ? `https://cdn.discordapp.com/emojis/${c.emojiId}.webp?size=128`
        : null;
}

const OFFICIAL_BADGES: Record<string, OfficialBadge> = {
    creator: {
        name: "Shift creator",
        description: "Créateur de SHIFT",
        rarity: "MYTHIC",
        infoLabel: "q6fwh",
        image: CREATOR_ICON,
        link: GITHUB_URL
    }
};

// Rempli par pullOfficial : { idDiscord: ["creator", ...] }
const officialBadges: Record<string, string[]> = {};
// Résultat de la dernière lecture de la table (affiché dans le diagnostic)
const officialState = { ok: false, message: "pas encore chargé" };

// ========================================
// RÉGLAGES
// ========================================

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

const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const isId = (v: unknown): v is string => typeof v === "string" && /^\d{15,25}$/.test(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const img = (v: unknown, max: number) => (typeof v === "string" && v.startsWith("data:image/") && v.length <= max ? v : "");

type RoleMode = "gradient" | "holographic";

interface SharedBoost {
    guildId: string;
    bannerImage: string;
    iconImage: string;
    tagText: string;
    tagIcon: string;
    roleStyleEnabled: boolean;
    roleId: string;
    roleMode: RoleMode;
    roleColor1: string;
    roleColor2: string;
    roleIcon: string;
}

interface ServerBoostConfig extends SharedBoost {
    enabled: boolean;
}

/** Couleurs du pseudo : accepte l'ancien format (nameColor / nameColor2) pour ne rien perdre. */
function cleanColors(raw: any): string[] {
    const list = Array.isArray(raw?.nameColors) ? raw.nameColors : [raw?.nameColor, raw?.nameColor2];
    return list.filter(isHex).slice(0, 5);
}

/** Nettoie un profil (réglages locaux ou données reçues d'internet). */
function cleanPublic(raw: any): PublicProfile {
    return {
        displayName: str(raw?.displayName, 32),
        bannerImage: img(raw?.bannerImage, 2600000),
        avatarImage: img(raw?.avatarImage, 1700000),
        bio: str(raw?.bio, 190),
        pronouns: str(raw?.pronouns, 40),
        themePrimary: isHex(raw?.themePrimary) ? raw.themePrimary : "",
        themeAccent: isHex(raw?.themeAccent) ? raw.themeAccent : "",
        nameFontId: isFontId(raw?.nameFontId) ? raw.nameFontId : 0,
        nameEffect: isEffect(raw?.nameEffect) ? raw.nameEffect : raw?.nameEffect === "jelly" ? "gummy" : "solid",
        nameColors: cleanColors(raw)
    };
}

function sanitizeNitro(raw: any): NitroProfile {
    if (!raw || typeof raw !== "object") return { ...DEFAULT_NITRO };
    return { enabled: raw.enabled === true, share: raw.share === true, ...cleanPublic(raw) };
}

function cleanSharedBoost(raw: any): SharedBoost | null {
    if (!raw || typeof raw !== "object" || !isId(raw.guildId)) return null;
    return {
        guildId: raw.guildId,
        bannerImage: img(raw.bannerImage, 2600000),
        iconImage: img(raw.iconImage, 1700000),
        tagText: str(raw.tagText, 4).trim(),
        tagIcon: img(raw.tagIcon, 350000),
        roleStyleEnabled: raw.roleStyleEnabled === true,
        roleId: isId(raw.roleId) ? raw.roleId : "",
        roleMode: raw.roleMode === "holographic" ? "holographic" : "gradient",
        roleColor1: isHex(raw.roleColor1) ? raw.roleColor1 : "#5865f2",
        roleColor2: isHex(raw.roleColor2) ? raw.roleColor2 : "#ff73fa",
        roleIcon: img(raw.roleIcon, 350000)
    };
}

function sanitizeBoost(raw: any): ServerBoostConfig {
    if (!raw || typeof raw !== "object") return { ...DEFAULT_BOOST };
    const shared = cleanSharedBoost({ ...raw, guildId: isId(raw.guildId) ? raw.guildId : "00000000000000000" });
    return {
        enabled: raw.enabled === true,
        guildId: isId(raw.guildId) ? raw.guildId : "",
        bannerImage: shared?.bannerImage ?? "",
        iconImage: shared?.iconImage ?? "",
        tagText: shared?.tagText ?? "",
        tagIcon: shared?.tagIcon ?? "",
        roleStyleEnabled: shared?.roleStyleEnabled ?? false,
        roleId: shared?.roleId ?? "",
        roleMode: shared?.roleMode ?? "gradient",
        roleColor1: shared?.roleColor1 ?? "#5865f2",
        roleColor2: shared?.roleColor2 ?? "#ff73fa",
        roleIcon: shared?.roleIcon ?? ""
    };
}

function cleanBadges(raw: unknown): SharedBadge[] {
    if (!Array.isArray(raw)) return [];
    return raw
        .slice(0, 20)
        .filter((b: any) => b && typeof b.id === "string" && typeof b.name === "string" && img(b.image, 100000))
        // Les badges officiels viennent uniquement du serveur : on écarte les imitations.
        .filter((b: any) => !/shift\s*creator|cr[ée]ateur\s*(de\s*)?shift|officiel/i.test(b.name))
        .map((b: any) => ({
            id: b.id.slice(0, 40),
            name: b.name.slice(0, 40),
            description: str(b.description, 100),
            // MYTHIC est réservé aux badges officiels du serveur.
            rarity: isRarity(b.rarity) ? (b.rarity === "MYTHIC" ? "EPIC" : b.rarity) : "COMMON",
            image: b.image,
            link: typeof b.link === "string" && isSafeLink(b.link) ? b.link.trim() : ""
        }));
}

interface PublicProfile {
    displayName: string;
    bannerImage: string;
    avatarImage: string;
    bio: string;
    pronouns: string;
    themePrimary: string;
    themeAccent: string;
    nameFontId: number;
    nameEffect: EffectKey;
    nameColors: string[];
}

interface NitroProfile extends PublicProfile {
    enabled: boolean;
    share: boolean;
}

interface RemoteProfile extends PublicProfile {
    badges: SharedBadge[];
    boost: SharedBoost | null;
}

const DEFAULT_NITRO: NitroProfile = {
    enabled: false,
    share: false,
    displayName: "",
    bannerImage: "",
    avatarImage: "",
    bio: "",
    pronouns: "",
    themePrimary: "",
    themeAccent: "",
    nameFontId: 0,
    nameEffect: "solid",
    nameColors: []
};

const DEFAULT_BOOST: ServerBoostConfig = {
    enabled: false,
    guildId: "",
    bannerImage: "",
    iconImage: "",
    tagText: "",
    tagIcon: "",
    roleStyleEnabled: false,
    roleId: "",
    roleMode: "gradient",
    roleColor1: "#5865f2",
    roleColor2: "#ff73fa",
    roleIcon: ""
};

interface AccountSnapshot {
    library: StoredBadge[];
    nitro: NitroProfile;
    boost: ServerBoostConfig;
    secret: string;
}

const settings = definePluginSettings({
    library: {
        type: OptionType.CUSTOM,
        default: [] as StoredBadge[]
    },
    nitro: {
        type: OptionType.CUSTOM,
        default: DEFAULT_NITRO as NitroProfile
    },
    boost: {
        type: OptionType.CUSTOM,
        default: DEFAULT_BOOST as ServerBoostConfig
    },
    secret: {
        type: OptionType.CUSTOM,
        default: "" as string // clé qui prouve que le profil en ligne est bien le tien
    },
    // Compte Discord auquel appartiennent les réglages ci-dessus (voir ensureAccount).
    activeOwner: {
        type: OptionType.CUSTOM,
        default: "" as string
    },
    // Réglages rangés des AUTRES comptes Discord utilisés sur cette même installation.
    vault: {
        type: OptionType.CUSTOM,
        default: {} as Record<string, AccountSnapshot>
    },
    manage: {
        type: OptionType.COMPONENT,
        component: () => <SettingsPanel />
    }
});

// ========================================
// UN JEU DE RÉGLAGES PAR COMPTE DISCORD
// ========================================
// Les réglages de Vencord sont communs à toute l'installation, pas à un compte Discord.
// Sans isolation, un deuxième compte ouvert sur le même ordinateur héritait des badges,
// du profil Nitro, du Boost et de la clé secrète du premier, et les publiait sous SON identifiant.
// Ici, les réglages actifs appartiennent à "activeOwner" ; en changeant de compte on range
// les réglages de l'ancien dans "vault" et on charge ceux du nouveau (ou des réglages vierges).

function ensureAccount(): string | null {
    const me = UserStore.getCurrentUser()?.id;
    if (!me) return null;

    const store = settings.store as any;
    const owner: string = typeof store.activeOwner === "string" ? store.activeOwner : "";
    if (owner === me) return me;

    if (!owner) {
        // Première utilisation de cette version : les réglages existants sont attribués au compte
        // qui ouvre SHIFT en premier (ouvre donc ton compte principal d'abord).
        store.activeOwner = me;
        return me;
    }

    const vault: Record<string, AccountSnapshot> = {
        ...(store.vault && typeof store.vault === "object" ? store.vault : {})
    };
    vault[owner] = { library: store.library, nitro: store.nitro, boost: store.boost, secret: store.secret };

    const snap = vault[me];
    delete vault[me];
    store.library = Array.isArray(snap?.library) ? snap.library : [];
    store.nitro = snap?.nitro ? sanitizeNitro(snap.nitro) : { ...DEFAULT_NITRO };
    store.boost = snap?.boost ? sanitizeBoost(snap.boost) : { ...DEFAULT_BOOST };
    store.secret = typeof snap?.secret === "string" ? snap.secret : "";
    store.vault = vault;
    store.activeOwner = me;

    // Les profils des autres dépendent de qui regarde : on recharge tout.
    lastPull = "";
    setTimeout(() => pullProfiles(true), 300);
    return me;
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

/** Recadre une image en carré. Optionnellement garde les GIF animés sous une taille limite. */
async function makeSquareImage(file: File, size: number, maxGifBytes = 0): Promise<string> {
    if (!file.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image");
    if (maxGifBytes > 0 && file.type === "image/gif") {
        if (file.size > maxGifBytes) throw new Error(`GIF trop lourd (${Math.round(maxGifBytes / 1000)} Ko maximum)`);
        return readFile(file);
    }
    const img = await loadImage(await readFile(file));
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const side = Math.min(img.width, img.height);
    canvas.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/png");
}

/** Bannière : on garde les GIF tels quels (animés), le reste est recadré au format bannière. */
async function makeBannerImage(file: File): Promise<string> {
    if (!file.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image");
    if (file.type === "image/gif") {
        if (file.size > 900000) throw new Error("GIF trop lourd (900 Ko maximum)");
        return readFile(file);
    }
    const img = await loadImage(await readFile(file));
    const canvas = document.createElement("canvas");
    canvas.width = BANNER_W;
    canvas.height = BANNER_H;
    const scale = Math.max(BANNER_W / img.width, BANNER_H / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    canvas.getContext("2d")!.drawImage(img, (BANNER_W - w) / 2, (BANNER_H - h) / 2, w, h);
    return canvas.toDataURL("image/jpeg", 0.8);
}

// ========================================
// BADGES SUR LES PROFILS
// ========================================

function openBadgeLinkModal(name: string, url: string, image: string) {
    openModal(props => (
        <ModalRoot {...props} size={ModalSize.SMALL}>
            <div className="shift-root" style={{ padding: 22, background: "var(--shift-card)" }}>
                <Styles />
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                    <img src={image} width={40} height={40} style={{ borderRadius: 10, objectFit: "cover", flexShrink: 0 }} alt="" />
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: "var(--shift-head)" }}>{name}</div>
                        <div className="shift-hint" style={{ margin: "2px 0 0" }}>Redirection vers un lien externe</div>
                    </div>
                </div>

                <p style={{ margin: "0 0 10px", lineHeight: 1.45 }}>
                    En continuant, tu vas être redirigé vers le lien associé à ce badge :
                </p>

                <div
                    className="shift-input"
                    style={{
                        marginBottom: 10,
                        wordBreak: "break-all",
                        fontFamily: "monospace",
                        fontSize: 12,
                        userSelect: "text"
                    }}
                >
                    {url}
                </div>

                <p className="shift-hint" style={{ margin: "0 0 18px", lineHeight: 1.45 }}>
                    ({LINK_DISCLAIMER})
                </p>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                    <button type="button" className="shift-btn ghost" onClick={props.onClose}>Annuler</button>
                    <button
                        type="button"
                        className="shift-btn"
                        onClick={() => {
                            openExternal(url);
                            props.onClose();
                        }}
                    >
                        Ouvrir le lien
                    </button>
                </div>
            </div>
        </ModalRoot>
    ));
}

interface BadgeFields {
    key: string;
    name: string;
    description: string;
    rarity: RarityKey;
    image: string;
    link?: string;
    infoLabel?: string;
}

function buildBadge(f: BadgeFields): ProfileBadge {
    const safeUrl = f.link && isSafeLink(f.link) ? f.link.trim() : "";
    const baseDesc = f.description || f.name;
    const badge = {
        id: f.key,                                  // OBLIGATOIRE : Discord l'exige
        name: f.name,                               // titre dans la fenêtre de détail
        description: safeUrl
            ? `${baseDesc} — Cliquer sur ce badge redirige vers le lien (${LINK_DISCLAIMER})`
            : baseDesc,                             // infobulle au survol
        detail: safeUrl
            ? `${baseDesc}\n\nLien : ${safeUrl}\nCliquer sur ce badge redirige vers ce lien (${LINK_DISCLAIMER})`
            : baseDesc,                             // carte de description de la fenêtre de détail
        infoLabel: f.infoLabel || BADGE_LABEL,      // texte à côté de « Unlocked »
        rarity: RARITIES[f.rarity].value,           // rareté
        iconSrc: f.image,
        position: BadgePosition.END,
        // Taille alignée sur les vrais badges Discord (18px)
        props: {
            style: {
                width: "18px",
                height: "18px",
                padding: "1px",
                boxSizing: "border-box",
                objectFit: "contain",
                borderRadius: "4px",
                ...(safeUrl ? { cursor: "pointer" } : {})
            }
        }
    } as ProfileBadge;

    if (safeUrl) {
        badge.link = safeUrl;
        badge.onClick = (event: any) => {
            event?.preventDefault?.();
            event?.stopPropagation?.();
            openBadgeLinkModal(f.name, safeUrl, f.image);
        };
    }
    return badge;
}

function badgesFor(userId: string): ProfileBadge[] {
    const result: ProfileBadge[] = [];

    // Badges officiels : décidés par le serveur (voir shift.sql).
    for (const key of officialBadges[userId] ?? []) {
        const o = OFFICIAL_BADGES[key];
        if (!o) continue;
        result.push(buildBadge({
            key: `shift_off_${key}`,
            name: o.name,
            description: o.description,
            rarity: o.rarity,
            image: o.image,
            link: o.link,
            infoLabel: o.infoLabel
        }));
    }

    // Tes badges personnels : visibles uniquement sur ton profil.
    const me = ensureAccount();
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

    // Badges perso partagés par les autres utilisateurs SHIFT.
    for (const b of remoteProfiles[userId]?.badges ?? []) {
        result.push(buildBadge({
            key: `shift_net_${userId}_${b.id}`,
            name: b.name,
            description: b.description,
            rarity: b.rarity,
            image: b.image,
            link: b.link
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
// SYNCHRONISATION SUPABASE
// ========================================
// Les requêtes passent par native.ts (processus principal de Discord) :
// Discord bloque les connexions directes depuis le client vers d'autres sites.

type SyncStatus = "idle" | "ok" | "error";
const syncState = { status: "idle" as SyncStatus, message: "Pas encore synchronisé", lastSync: 0, count: 0 };
const syncListeners = new Set<() => void>();

function setSync(patch: Partial<typeof syncState>) {
    Object.assign(syncState, patch);
    syncListeners.forEach(fn => fn());
}

function useSyncState() {
    const [, force] = useState(0);
    useEffect(() => {
        const fn = () => force(n => n + 1);
        syncListeners.add(fn);
        return () => { syncListeners.delete(fn); };
    }, []);
    return syncState;
}

interface NativeReply { ok: boolean; status: number; data: any; }

function getNative(): { supabase(method: "GET" | "POST", path: string, body?: unknown): Promise<NativeReply>; } | null {
    try {
        const helpers = (VencordNative as any).pluginHelpers ?? {};
        return (Object.values(helpers).find((h: any) => typeof h?.supabase === "function") as any) ?? null;
    } catch {
        return null;
    }
}

async function sbRequest(method: "GET" | "POST", path: string, body?: unknown) {
    const native = getNative();
    if (!native) throw new Error("native.ts introuvable : relance Discord après le build");
    return native.supabase(method, path, body);
}

function sbError(res: NativeReply) {
    const detail = typeof res.data === "string" ? res.data : res.data?.message ?? JSON.stringify(res.data ?? "");
    if (/cl[ée] de modification incorrecte/i.test(String(detail))) {
        return new Error(
            "Ce profil en ligne est déjà lié à une autre clé SHIFT (autre installation, ou réglages réinitialisés). "
            + "Libère-le dans Supabase avec l'étape 1 de shift.sql, puis clique sur « Synchroniser maintenant »."
        );
    }
    const hint = res.status === 404 ? " (as-tu lancé shift.sql et shift-official.sql dans Supabase ?)" : "";
    return new Error(`HTTP ${res.status} ${String(detail).slice(0, 140)}${hint}`);
}

/** Clé secrète (créée une fois) : seule elle permet de modifier ton profil en ligne. */
function getSecret(): string {
    let secret = settings.store.secret;
    if (typeof secret !== "string" || secret.length < 32) {
        const bytes = crypto.getRandomValues(new Uint8Array(32));
        secret = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
        settings.store.secret = secret;
    }
    return secret;
}

const emptyProfile = (): PublicProfile => ({
    displayName: "", bannerImage: "", avatarImage: "", bio: "", pronouns: "",
    themePrimary: "", themeAccent: "", nameFontId: 0, nameEffect: "solid", nameColors: []
});

const pickPublic = (p: PublicProfile): PublicProfile => ({
    displayName: p.displayName,
    bannerImage: p.bannerImage,
    avatarImage: p.avatarImage,
    bio: p.bio,
    pronouns: p.pronouns,
    themePrimary: p.themePrimary,
    themeAccent: p.themeAccent,
    nameFontId: p.nameFontId,
    nameEffect: p.nameEffect,
    nameColors: [...p.nameColors]
});

const isEmptyRemote = (p: RemoteProfile) =>
    p.badges.length === 0
    && !p.boost
    && JSON.stringify(pickPublic(p)) === JSON.stringify(emptyProfile());

function sharedBadges(): SharedBadge[] {
    return sanitize(settings.store.library)
        .filter(b => b.enabled)
        .map(b => ({ id: b.id, name: b.name, description: b.description, rarity: b.rarity, image: b.image, link: b.link }));
}

function rowToRemote(r: any): RemoteProfile {
    const d = r?.data && typeof r.data === "object"
        ? r.data
        : { displayName: r?.display_name, bannerImage: r?.banner, themePrimary: r?.primary_color, themeAccent: r?.accent_color };
    return {
        ...cleanPublic(d),
        badges: cleanBadges(d?.badges),
        boost: cleanSharedBoost(d?.boost)
    };
}

// Profils & boosts des autres utilisateurs SHIFT (remplis par pullProfiles)
const remoteProfiles: Record<string, RemoteProfile> = {};
let lastPull = "";

/** Charge la liste des badges officiels (table en lecture seule côté public). */
async function pullOfficial() {
    try {
        const res = await sbRequest("GET", "/rest/v1/shift_official_badges?select=user_id,badge&limit=1000");
        if (!res.ok) throw sbError(res);
        const next: Record<string, string[]> = {};
        for (const r of (Array.isArray(res.data) ? res.data : []) as any[]) {
            if (typeof r?.user_id === "string" && typeof r?.badge === "string" && r.badge in OFFICIAL_BADGES) {
                (next[r.user_id] ??= []).push(r.badge);
            }
        }
        for (const k of Object.keys(officialBadges)) delete officialBadges[k];
        Object.assign(officialBadges, next);
        officialState.ok = true;
        officialState.message = `lecture réussie, ${Object.keys(next).length} compte(s) avec un badge officiel`;
        setSync({});
    } catch (e: any) {
        // Table absente ou serveur injoignable : on garde l'état précédent, mais on l'affiche dans le diagnostic.
        console.warn("[SHIFT] Badges officiels indisponibles", e);
        officialState.ok = false;
        officialState.message = String(e?.message ?? e);
        setSync({});
    }
}

async function pullProfiles(full: boolean) {
    await pullOfficial();
    try {
        const me = UserStore.getCurrentUser()?.id;
        if (full) lastPull = "";
        let path = "/rest/v1/shift_profiles?select=user_id,data,display_name,banner,primary_color,accent_color,updated_at&limit=1000";
        if (me) path += `&user_id=neq.${me}`;
        if (lastPull) path += `&updated_at=gt.${encodeURIComponent(lastPull)}`;

        const res = await sbRequest("GET", path);
        if (!res.ok) throw sbError(res);

        for (const r of (Array.isArray(res.data) ? res.data : []) as any[]) {
            if (typeof r?.user_id !== "string") continue;
            const p = rowToRemote(r);
            if (isEmptyRemote(p)) delete remoteProfiles[r.user_id];
            else remoteProfiles[r.user_id] = p;
            if (typeof r.updated_at === "string" && r.updated_at > lastPull) lastPull = r.updated_at;
        }
        // Les chargements « incrémentaux » ne voient jamais les lignes supprimées :
        // on compare avec la liste légère des identifiants encore présents en ligne.
        const aliveRes = await sbRequest("GET", "/rest/v1/shift_profiles?select=user_id&limit=5000");
        if (aliveRes.ok && Array.isArray(aliveRes.data)) {
            const alive = new Set<string>(aliveRes.data.map((r: any) => r?.user_id));
            for (const id of Object.keys(remoteProfiles)) if (!alive.has(id)) delete remoteProfiles[id];
        }
        setSync({
            status: "ok",
            message: full ? "Profils chargés" : "À jour",
            lastSync: Date.now(),
            count: Object.keys(remoteProfiles).length
        });
        syncProfiles();
        syncGuildBoosts();
    } catch (e: any) {
        setSync({ status: "error", message: String(e?.message ?? e) });
    }
}

function serializeBoost(b: ServerBoostConfig): SharedBoost {
    return {
        guildId: b.guildId,
        bannerImage: b.bannerImage,
        iconImage: b.iconImage,
        tagText: b.tagText,
        tagIcon: b.tagIcon,
        roleStyleEnabled: b.roleStyleEnabled,
        roleId: b.roleId,
        roleMode: b.roleMode,
        roleColor1: b.roleColor1,
        roleColor2: b.roleColor2,
        roleIcon: b.roleIcon
    };
}

/** Publie ton profil, tes badges et/ou ton boost de serveur, ou supprime ta ligne si tout est coupé. */
async function pushMyProfile(force: boolean) {
    try {
        const me = ensureAccount();
        if (!me) return;
        const n = sanitizeNitro(settings.store.nitro);
        const b = sanitizeBoost(settings.store.boost);
        const hasBoost = b.enabled && isId(b.guildId);
        const shouldExistOnline = n.share || hasBoost;

        if (!shouldExistOnline && !force) return;

        const secret = getSecret();
        let res: NativeReply;
        if (shouldExistOnline) {
            const data = {
                v: 2,
                ...(n.share && n.enabled ? pickPublic(n) : emptyProfile()),
                badges: n.share ? sharedBadges() : [],
                boost: hasBoost ? serializeBoost(b) : null
            };
            res = await sbRequest("POST", "/rest/v1/rpc/shift_upsert_profile_v2", { p_user_id: me, p_secret: secret, p_data: data });
        } else {
            res = await sbRequest("POST", "/rest/v1/rpc/shift_delete_profile", { p_user_id: me, p_secret: secret });
        }
        if (!res.ok) throw sbError(res);
        setSync({ status: "ok", message: shouldExistOnline ? "Synchronisé en ligne" : "Données retirées d'internet", lastSync: Date.now() });
    } catch (e: any) {
        setSync({ status: "error", message: String(e?.message ?? e) });
    }
}

let pushTimer: ReturnType<typeof setTimeout> | undefined;
/** Renvoie le profil dans 1,5 s (évite d'envoyer à chaque clic). */
function schedulePush() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => pushMyProfile(false), 1500);
}

let bootTimer: ReturnType<typeof setTimeout> | undefined;
let pullTimer: ReturnType<typeof setInterval> | undefined;

function startSync() {
    bootTimer = setTimeout(async () => {
        await pullProfiles(true);
        await pushMyProfile(false);
    }, 4000);
    pullTimer = setInterval(() => pullProfiles(false), 5 * 60 * 1000);
}

function stopSync() {
    clearTimeout(bootTimer);
    clearTimeout(pushTimer);
    clearInterval(pullTimer);
}

// ========================================
// OUTILS DE PROPRIÉTÉS DYNAMIQUES (Guild / Role / User)
// ========================================

interface SavedProp<T = any> {
    hadOwn: boolean;
    value: T;
}

function saveProp<T>(obj: any, key: string): SavedProp<T> {
    return {
        hadOwn: Object.prototype.hasOwnProperty.call(obj, key),
        value: obj[key]
    };
}

function setProp(obj: any, key: string, value: any) {
    Object.defineProperty(obj, key, {
        value,
        configurable: true,
        writable: true,
        enumerable: true
    });
}

function restoreProp(obj: any, key: string, saved: SavedProp) {
    if (saved.hadOwn) setProp(obj, key, saved.value);
    else delete obj[key];
}

// ========================================
// NITRO PROFILE & TAG : APPLICATION SUR DISCORD (côté client uniquement)
// ========================================

const touchedUsers = new WeakSet<object>();
const touchedProfiles = new WeakSet<object>();
const originalUsers = new Map<string, { globalName: string | null; styles: any; primaryGuild: SavedProp; }>();
const originalFields = new Map<string, any>();

const hexToInt = (hex: string) => parseInt(hex.slice(1), 16);

/** Couleurs à envoyer à Discord : exactement le nombre attendu par l'effet (complété si besoin). */
function styleColors(p: PublicProfile): string[] {
    const need = NAME_EFFECTS[p.nameEffect].colors;
    const chosen = p.nameColors.filter(isHex);
    if (!chosen.length) {
        if (p.nameEffect === "solid") return []; // « couleur par défaut »
        chosen.push("#ffffff");
    }
    return Array.from({ length: need }, (_, i) => chosen[i % chosen.length]);
}

let styleShape: { key: string; camel: boolean; } | null = null;

function detectStyleShape() {
    if (styleShape) return styleShape;
    try {
        const users = (UserStore as any).getUsers?.() ?? {};
        for (const u of Object.values(users) as any[]) {
            for (const key of ["displayNameStyles", "display_name_styles"]) {
                const v = u?.[key];
                if (v && typeof v === "object") {
                    styleShape = { key, camel: "fontId" in v };
                    return styleShape;
                }
            }
        }
    } catch { /* on réessaiera plus tard */ }
    return null;
}

function userTagFor(userId: string): { guildId: string; tagText: string; tagIcon: string; } | null {
    const me = ensureAccount();
    if (me && userId === me) {
        const b = sanitizeBoost(settings.store.boost);
        if (b.enabled && isId(b.guildId) && b.tagText) {
            return { guildId: b.guildId, tagText: b.tagText, tagIcon: b.tagIcon };
        }
        return null;
    }
    const rb = remoteProfiles[userId]?.boost;
    if (rb && isId(rb.guildId) && rb.tagText) {
        return { guildId: rb.guildId, tagText: rb.tagText, tagIcon: rb.tagIcon };
    }
    return null;
}

function wantedProfiles(): Map<string, PublicProfile> {
    const wanted = new Map<string, PublicProfile>();
    const me = ensureAccount();
    // Jamais de profil « distant » pour soi-même : seuls les réglages locaux du compte actif comptent.
    for (const [id, p] of Object.entries(remoteProfiles)) if (id !== me) wanted.set(id, p);
    const nitro = sanitizeNitro(settings.store.nitro);
    if (me && nitro.enabled) wanted.set(me, nitro);
    return wanted;
}

function applyUser(id: string, p: PublicProfile | null, tagInfo: { guildId: string; tagText: string; tagIcon: string; } | null) {
    const user = UserStore.getUser(id) as any;
    if (!user) return;
    const shape = detectStyleShape();

    if (p || tagInfo) {
        if (!touchedUsers.has(user)) {
            originalUsers.set(id, {
                globalName: user.globalName ?? null,
                styles: shape ? user[shape.key] ?? null : null,
                primaryGuild: saveProp(user, "primaryGuild")
            });
            touchedUsers.add(user);
        }
        const o = originalUsers.get(id)!;

        if (p) {
            user.globalName = p.displayName.trim() || o.globalName;

            if (p.avatarImage) {
                const url = p.avatarImage;
                user.getAvatarURL = () => url;
            } else if (Object.prototype.hasOwnProperty.call(user, "getAvatarURL")) {
                delete user.getAvatarURL;
            }

            if (shape) {
                if (p.nameFontId > 0) {
                    const colors = styleColors(p).map(hexToInt);
                    const effectId = NAME_EFFECTS[p.nameEffect].id;
                    user[shape.key] = shape.camel
                        ? { fontId: p.nameFontId, effectId, colors }
                        : { font_id: p.nameFontId, effect_id: effectId, colors };
                } else {
                    user[shape.key] = o.styles;
                }
            }
        } else {
            user.globalName = o.globalName;
            if (Object.prototype.hasOwnProperty.call(user, "getAvatarURL")) delete user.getAvatarURL;
            if (shape) user[shape.key] = o.styles;
        }

        if (tagInfo) {
            try {
                setProp(user, "primaryGuild", {
                    identityGuildId: tagInfo.guildId,
                    identityEnabled: true,
                    tag: tagInfo.tagText,
                    badge: tagInfo.tagIcon ? "shift_tag" : o.primaryGuild.value?.badge ?? null
                });
            } catch { /* ignore */ }
        } else {
            try { restoreProp(user, "primaryGuild", o.primaryGuild); } catch { /* ignore */ }
        }
    } else if (touchedUsers.has(user)) {
        const o = originalUsers.get(id);
        user.globalName = o?.globalName ?? null;
        if (Object.prototype.hasOwnProperty.call(user, "getAvatarURL")) delete user.getAvatarURL;
        if (shape) user[shape.key] = o?.styles ?? null;
        if (o?.primaryGuild) {
            try { restoreProp(user, "primaryGuild", o.primaryGuild); } catch { /* ignore */ }
        }
        touchedUsers.delete(user);
        originalUsers.delete(id);
    } else {
        originalUsers.delete(id);
    }
}

function applyFields(id: string, p: PublicProfile | null) {
    const prof = (UserProfileStore as any).getUserProfile?.(id);
    if (!prof) return;

    if (p) {
        if (!touchedProfiles.has(prof)) {
            originalFields.set(id, {
                bio: prof.bio,
                pronouns: prof.pronouns,
                themeColors: prof.themeColors,
                banner: prof.banner,
                premiumType: prof.premiumType
            });
            touchedProfiles.add(prof);
        }
        const o = originalFields.get(id) ?? {};
        const theme = isHex(p.themePrimary) && isHex(p.themeAccent);
        prof.bio = p.bio.trim() ? p.bio : o.bio;
        prof.pronouns = p.pronouns.trim() ? p.pronouns : o.pronouns;
        prof.themeColors = theme ? [hexToInt(p.themePrimary), hexToInt(p.themeAccent)] : o.themeColors;
        prof.banner = p.bannerImage ? "shift" : o.banner;   // faux hash : l'image réelle vient du patch getBannerURL
        prof.premiumType = p.bannerImage || theme ? 2 : o.premiumType;
    } else if (touchedProfiles.has(prof)) {
        Object.assign(prof, originalFields.get(id) ?? {});
        touchedProfiles.delete(prof);
        originalFields.delete(id);
    } else {
        originalFields.delete(id);
    }
}

function syncProfiles() {
    try {
        const wanted = wantedProfiles();
        const me = UserStore.getCurrentUser()?.id;
        const ids = new Set<string>([...wanted.keys(), ...originalUsers.keys(), ...originalFields.keys()]);
        if (me) ids.add(me);
        for (const id of Object.keys(remoteProfiles)) ids.add(id);

        for (const id of ids) {
            const p = wanted.get(id) ?? null;
            const tag = userTagFor(id);
            applyUser(id, p, tag);
            applyFields(id, p);
        }
        (UserStore as any).emitChange?.();
        (UserProfileStore as any).emitChange?.();
    } catch (e) {
        console.error("[SHIFT] Erreur pendant l'application des profils", e);
    }
}

function restoreAllProfiles() {
    const ids = new Set<string>([...originalUsers.keys(), ...originalFields.keys()]);
    for (const id of ids) {
        applyUser(id, null, null);
        applyFields(id, null);
    }
    (UserStore as any).emitChange?.();
    (UserProfileStore as any).emitChange?.();
}

let bannerCalls = 0; // sert au diagnostic : > 0 = le patch de bannière est bien actif

/** Le profil perso à afficher pour cet utilisateur, s'il y en a un. */
function profileFor(userId?: string): PublicProfile | null {
    if (!userId) return null;
    if (userId === ensureAccount()) {
        const nitro = sanitizeNitro(settings.store.nitro);
        return nitro.enabled ? nitro : null;
    }
    return remoteProfiles[userId] ?? null;
}

function realNameOf(user: any): string {
    const original = originalUsers.has(user?.id) ? originalUsers.get(user.id)!.globalName : user?.globalName;
    return original || user?.username || "Utilisateur";
}

/** Avatar d'origine (sans notre remplacement), pour l'aperçu. */
function avatarOf(user: any): string | null {
    try {
        const proto = Object.getPrototypeOf(user);
        return proto?.getAvatarURL?.call(user, undefined, 128, false) ?? null;
    } catch {
        return null;
    }
}

// ========================================
// SERVEUR BOOST : APPLICATION SUR DISCORD (serveur + tag + rôles dégradés)
// ========================================

const touchedGuilds = new WeakSet<object>();
const originalGuilds = new Map<string, {
    premiumTier: SavedProp<number>;
    premiumSubscriberCount: SavedProp<number>;
    features: SavedProp<Set<string> | string[]>;
    banner: SavedProp<string | null>;
    icon: SavedProp<string | null>;
}>();

const touchedRoles = new WeakSet<object>();
const originalRoles = new Map<string, {
    color: SavedProp<number>;
    colorString: SavedProp<string | null>;
    colors: SavedProp<any>;
    colorStrings: SavedProp<any>;
    icon: SavedProp<string | null>;
}>();

let origGetGuildBannerURL: any = null;
let origGetGuildIconURL: any = null;
let origGetRoleIconURL: any = null;
let origGetClanBadgeURL: any = null;
let origGetGuildTagBadgeURL: any = null;

interface RoleBoostStyle {
    roleId: string;
    mode: RoleMode;
    color1: string;
    color2: string;
    roleIcon: string;
}

interface GuildBoostSummary {
    count: number;
    bannerImage: string;
    iconImage: string;
    tagText: string;
    tagIcon: string;
    roleStyles: RoleBoostStyle[];
    boostedByMe: boolean;
}

function boostInfoFor(guildId: string): GuildBoostSummary | null {
    if (!isId(guildId)) return null;
    let count = 0;
    let bannerImage = "";
    let iconImage = "";
    let tagText = "";
    let tagIcon = "";
    let boostedByMe = false;
    const roleStyles: RoleBoostStyle[] = [];

    const addRoleStyle = (b: SharedBoost) => {
        if (!b.roleStyleEnabled || !isId(b.roleId)) return;
        if (roleStyles.some(r => r.roleId === b.roleId)) return;
        roleStyles.push({
            roleId: b.roleId,
            mode: b.roleMode,
            color1: b.roleColor1,
            color2: b.roleColor2,
            roleIcon: b.roleIcon
        });
    };

    const mine = sanitizeBoost(settings.store.boost);
    if (mine.enabled && mine.guildId === guildId) {
        count++;
        boostedByMe = true;
        bannerImage = mine.bannerImage;
        iconImage = mine.iconImage;
        tagText = mine.tagText;
        tagIcon = mine.tagIcon;
        addRoleStyle(mine);
    }

    const meId = UserStore.getCurrentUser()?.id;
    for (const [uid, r] of Object.entries(remoteProfiles)) {
        if (uid === meId) continue; // déjà compté via les réglages locaux
        const rb = r.boost;
        if (!rb || rb.guildId !== guildId) continue;
        count++;
        if (!bannerImage && rb.bannerImage) bannerImage = rb.bannerImage;
        if (!iconImage && rb.iconImage) iconImage = rb.iconImage;
        if (!tagText && rb.tagText) tagText = rb.tagText;
        if (!tagIcon && rb.tagIcon) tagIcon = rb.tagIcon;
        addRoleStyle(rb);
    }

    return count > 0 ? { count, bannerImage, iconImage, tagText, tagIcon, roleStyles, boostedByMe } : null;
}

function cloneFeatures(features: any): Set<string> | string[] {
    if (features instanceof Set) return new Set(features);
    if (Array.isArray(features)) return [...features];
    return new Set<string>();
}

function mergeBoostFeatures(orig: Set<string> | string[]): Set<string> | string[] {
    const next = new Set(orig);
    for (const f of BOOST_FEATURES) next.add(f);
    return orig instanceof Set ? next : Array.from(next);
}

function applyGuildBoost(guild: any, info: GuildBoostSummary | null) {
    if (!guild || typeof guild.id !== "string") return;

    if (info) {
        if (!touchedGuilds.has(guild)) {
            const feat = saveProp<Set<string> | string[]>(guild, "features");
            originalGuilds.set(guild.id, {
                premiumTier: saveProp(guild, "premiumTier"),
                premiumSubscriberCount: saveProp(guild, "premiumSubscriberCount"),
                features: { hadOwn: feat.hadOwn, value: cloneFeatures(feat.value) },
                banner: saveProp(guild, "banner"),
                icon: saveProp(guild, "icon")
            });
            touchedGuilds.add(guild);
        }
        const o = originalGuilds.get(guild.id)!;
        setProp(guild, "premiumTier", 3);
        setProp(guild, "premiumSubscriberCount", Math.max(o.premiumSubscriberCount.value ?? 0, 14) + Math.max(0, info.count - 1));
        setProp(guild, "features", mergeBoostFeatures(o.features.value));

        if (info.bannerImage) {
            const url = info.bannerImage;
            setProp(guild, "banner", o.banner.value || "shift");
            setProp(guild, "getBannerURL", () => url);
        } else {
            restoreProp(guild, "banner", o.banner);
            if (Object.prototype.hasOwnProperty.call(guild, "getBannerURL")) delete guild.getBannerURL;
        }

        if (info.iconImage) {
            const url = info.iconImage;
            setProp(guild, "icon", o.icon.value || "shift");
            setProp(guild, "getIconURL", () => url);
        } else {
            restoreProp(guild, "icon", o.icon);
            if (Object.prototype.hasOwnProperty.call(guild, "getIconURL")) delete guild.getIconURL;
        }
    } else if (touchedGuilds.has(guild)) {
        const o = originalGuilds.get(guild.id);
        if (o) {
            restoreProp(guild, "premiumTier", o.premiumTier);
            restoreProp(guild, "premiumSubscriberCount", o.premiumSubscriberCount);
            restoreProp(guild, "features", { hadOwn: o.features.hadOwn, value: cloneFeatures(o.features.value) });
            restoreProp(guild, "banner", o.banner);
            restoreProp(guild, "icon", o.icon);
        }
        if (Object.prototype.hasOwnProperty.call(guild, "getBannerURL")) delete guild.getBannerURL;
        if (Object.prototype.hasOwnProperty.call(guild, "getIconURL")) delete guild.getIconURL;
        touchedGuilds.delete(guild);
        originalGuilds.delete(guild.id);
    }
}

function getRolesMap(guildId: string): Record<string, any> {
    try {
        const raw = (GuildRoleStore as any)?.getRoles?.(guildId);
        if (!raw) return {};
        if (Array.isArray(raw)) {
            const map: Record<string, any> = {};
            for (const r of raw) if (r?.id) map[r.id] = r;
            return map;
        }
        return raw;
    } catch {
        return {};
    }
}

function applyRoleStyle(guildId: string, role: any, style: RoleBoostStyle | null) {
    if (!role || typeof role.id !== "string") return;
    const key = `${guildId}:${role.id}`;

    if (style) {
        if (!touchedRoles.has(role)) {
            originalRoles.set(key, {
                color: saveProp(role, "color"),
                colorString: saveProp(role, "colorString"),
                colors: saveProp(role, "colors"),
                colorStrings: saveProp(role, "colorStrings"),
                icon: saveProp(role, "icon")
            });
            touchedRoles.add(role);
        }
        const isHolo = style.mode === "holographic";
        const c1 = isHolo ? HOLO_COLORS.primaryHex : style.color1;
        const c2 = isHolo ? HOLO_COLORS.secondaryHex : style.color2;
        const c3 = isHolo ? HOLO_COLORS.tertiaryHex : null;

        setProp(role, "color", isHolo ? HOLO_COLORS.primary : hexToInt(c1));
        setProp(role, "colorString", c1);
        setProp(role, "colors", {
            primary_color: isHolo ? HOLO_COLORS.primary : hexToInt(c1),
            secondary_color: isHolo ? HOLO_COLORS.secondary : hexToInt(c2),
            tertiary_color: isHolo ? HOLO_COLORS.tertiary : null
        });
        setProp(role, "colorStrings", {
            primaryColor: c1,
            secondaryColor: c2,
            tertiaryColor: c3
        });
        if (style.roleIcon) {
            setProp(role, "icon", "shift_role");
        }
    } else if (touchedRoles.has(role)) {
        const o = originalRoles.get(key);
        if (o) {
            restoreProp(role, "color", o.color);
            restoreProp(role, "colorString", o.colorString);
            restoreProp(role, "colors", o.colors);
            restoreProp(role, "colorStrings", o.colorStrings);
            restoreProp(role, "icon", o.icon);
        }
        touchedRoles.delete(role);
        originalRoles.delete(key);
    }
}

function syncGuildBoosts() {
    try {
        ensureAccount();
        const guilds = (GuildStore as any).getGuilds?.() ?? {};
        const wantedRoleStyles = new Map<string, RoleBoostStyle>();

        for (const g of Object.values(guilds) as any[]) {
            if (!g?.id) continue;
            const info = boostInfoFor(g.id);
            try {
                applyGuildBoost(g, info);
            } catch (err) {
                console.warn("[SHIFT] Impossible de modifier le serveur", g.id, err);
            }
            if (info) {
                for (const rs of info.roleStyles) wantedRoleStyles.set(`${g.id}:${rs.roleId}`, rs);
            }
        }

        // Mettre à jour / restaurer les rôles modifiés
        const roleKeys = new Set<string>([...wantedRoleStyles.keys(), ...originalRoles.keys()]);
        for (const key of roleKeys) {
            const [gid, rid] = key.split(":");
            const role = getRolesMap(gid)[rid];
            if (!role) {
                originalRoles.delete(key);
                continue;
            }
            try {
                applyRoleStyle(gid, role, wantedRoleStyles.get(key) ?? null);
            } catch { /* ignore */ }
        }

        (GuildStore as any).emitChange?.();
        (GuildRoleStore as any).emitChange?.();
        syncProfiles();
    } catch (e) {
        console.error("[SHIFT] Erreur pendant l'application du Serveur Boost", e);
    }
}

function restoreAllGuilds() {
    try {
        const guilds = (GuildStore as any).getGuilds?.() ?? {};
        for (const id of [...originalGuilds.keys()]) {
            const g = guilds[id] ?? (GuildStore as any).getGuild?.(id);
            if (g) applyGuildBoost(g, null);
            else originalGuilds.delete(id);
        }
        for (const key of [...originalRoles.keys()]) {
            const [gid, rid] = key.split(":");
            const role = getRolesMap(gid)[rid];
            if (role) applyRoleStyle(gid, role, null);
            else originalRoles.delete(key);
        }
        (GuildStore as any).emitChange?.();
        (GuildRoleStore as any).emitChange?.();
    } catch (e) {
        console.error("[SHIFT] Erreur pendant la restauration des serveurs", e);
    }
}

function customRoleIconFor(roleId?: string): string {
    if (!roleId) return "";
    const mine = sanitizeBoost(settings.store.boost);
    if (mine.enabled && mine.roleStyleEnabled && mine.roleId === roleId && mine.roleIcon) return mine.roleIcon;
    for (const r of Object.values(remoteProfiles)) {
        if (r.boost?.roleStyleEnabled && r.boost.roleId === roleId && r.boost.roleIcon) return r.boost.roleIcon;
    }
    return "";
}

function installGuildIconHooks() {
    try {
        const iu = IconUtils as any;
        if (!iu) return;
        if (typeof iu.getGuildBannerURL === "function" && !origGetGuildBannerURL) {
            origGetGuildBannerURL = iu.getGuildBannerURL;
            iu.getGuildBannerURL = function (arg: any, ...rest: any[]) {
                const custom = arg?.id ? boostInfoFor(arg.id)?.bannerImage : "";
                if (custom) return custom;
                return origGetGuildBannerURL.call(this, arg, ...rest);
            };
        }
        if (typeof iu.getGuildIconURL === "function" && !origGetGuildIconURL) {
            origGetGuildIconURL = iu.getGuildIconURL;
            iu.getGuildIconURL = function (arg: any, ...rest: any[]) {
                const custom = arg?.id ? boostInfoFor(arg.id)?.iconImage : "";
                if (custom) return custom;
                return origGetGuildIconURL.call(this, arg, ...rest);
            };
        }
        if (typeof iu.getRoleIconURL === "function" && !origGetRoleIconURL) {
            origGetRoleIconURL = iu.getRoleIconURL;
            iu.getRoleIconURL = function (arg: any, ...rest: any[]) {
                const custom = customRoleIconFor(arg?.roleId ?? arg?.id);
                if (custom) return custom;
                return origGetRoleIconURL.call(this, arg, ...rest);
            };
        }
        if (typeof iu.getGuildTagBadgeURL === "function" && !origGetGuildTagBadgeURL) {
            origGetGuildTagBadgeURL = iu.getGuildTagBadgeURL;
            iu.getGuildTagBadgeURL = function (arg: any, ...rest: any[]) {
                const gid = typeof arg === "string" ? arg : arg?.guildId ?? arg?.id;
                const custom = gid ? boostInfoFor(gid)?.tagIcon : "";
                if (custom) return custom;
                return origGetGuildTagBadgeURL.call(this, arg, ...rest);
            };
        }
        if (typeof iu.getClanBadgeURL === "function" && !origGetClanBadgeURL) {
            origGetClanBadgeURL = iu.getClanBadgeURL;
            iu.getClanBadgeURL = function (arg: any, ...rest: any[]) {
                const gid = typeof arg === "string" ? arg : arg?.guildId ?? arg?.id;
                const custom = gid ? boostInfoFor(gid)?.tagIcon : "";
                if (custom) return custom;
                return origGetClanBadgeURL.call(this, arg, ...rest);
            };
        }
    } catch { /* ignore si IconUtils non modifiable */ }
}

function removeGuildIconHooks() {
    try {
        const iu = IconUtils as any;
        if (!iu) return;
        if (origGetGuildBannerURL) { iu.getGuildBannerURL = origGetGuildBannerURL; origGetGuildBannerURL = null; }
        if (origGetGuildIconURL) { iu.getGuildIconURL = origGetGuildIconURL; origGetGuildIconURL = null; }
        if (origGetRoleIconURL) { iu.getRoleIconURL = origGetRoleIconURL; origGetRoleIconURL = null; }
        if (origGetGuildTagBadgeURL) { iu.getGuildTagBadgeURL = origGetGuildTagBadgeURL; origGetGuildTagBadgeURL = null; }
        if (origGetClanBadgeURL) { iu.getClanBadgeURL = origGetClanBadgeURL; origGetClanBadgeURL = null; }
    } catch { /* ignore */ }
}

/** Liste les serveurs Discord de l'utilisateur avec leurs infos d'origine. */
function listUserGuilds(): Array<{ id: string; name: string; realTier: number; realCount: number; iconUrl: string | null; bannerUrl: string | null; }> {
    try {
        const guilds = Object.values((GuildStore as any).getGuilds?.() ?? {}) as any[];
        return guilds
            .filter(g => g && typeof g.id === "string" && typeof g.name === "string")
            .map(g => {
                const orig = originalGuilds.get(g.id);
                const iconHash = orig ? orig.icon.value : g.icon;
                const bannerHash = orig ? orig.banner.value : g.banner;
                let iconUrl: string | null = null;
                let bannerUrl: string | null = null;
                try {
                    if (iconHash && origGetGuildIconURL) iconUrl = origGetGuildIconURL({ id: g.id, icon: iconHash, size: 128, canAnimate: true });
                    else if (iconHash && typeof Object.getPrototypeOf(g)?.getIconURL === "function") iconUrl = Object.getPrototypeOf(g).getIconURL.call(g, 128, true);
                    else if (iconHash) iconUrl = `https://cdn.discordapp.com/icons/${g.id}/${iconHash}.webp?size=128`;
                } catch { /* ignore */ }
                try {
                    if (bannerHash && origGetGuildBannerURL) bannerUrl = origGetGuildBannerURL({ id: g.id, banner: bannerHash }, true);
                    else if (bannerHash) bannerUrl = `https://cdn.discordapp.com/banners/${g.id}/${bannerHash}.webp?size=512`;
                } catch { /* ignore */ }
                return {
                    id: g.id,
                    name: g.name,
                    realTier: orig ? orig.premiumTier.value : (g.premiumTier ?? 0),
                    realCount: orig ? orig.premiumSubscriberCount.value : (g.premiumSubscriberCount ?? 0),
                    iconUrl,
                    bannerUrl
                };
            })
            .sort((a, b) => a.name.localeCompare(b.name, "fr"));
    } catch {
        return [];
    }
}

function listGuildRoles(guildId: string): Array<{ id: string; name: string; colorHex: string; position: number; }> {
    if (!isId(guildId)) return [];
    return Object.values(getRolesMap(guildId))
        .filter((r: any) => r && typeof r.id === "string" && r.id !== guildId && r.name !== "@everyone")
        .map((r: any) => {
            const orig = originalRoles.get(`${guildId}:${r.id}`);
            const colorNum = orig ? orig.color.value : (r.color ?? 0);
            const hex = colorNum > 0 ? `#${colorNum.toString(16).padStart(6, "0")}` : "#b5bac1";
            return {
                id: r.id,
                name: String(r.name || "Rôle"),
                colorHex: hex,
                position: Number(r.position ?? 0)
            };
        })
        .sort((a, b) => b.position - a.position);
}

// ========================================
// STYLES (DA Noir profond & #5865F2 + animations fluides)
// ========================================

const CSS = `
@import url("https://fonts.googleapis.com/css2?family=Cherry+Bomb+One&family=Chicle&family=Cinzel:wght@700&family=Kalam:wght@700&family=MuseoModerno:wght@600&family=New+Rocker&family=Orbitron:wght@700&family=Pixelify+Sans:wght@600&family=Playpen+Sans:wght@600&family=UnifrakturCook&family=Zilla+Slab:wght@700&display=swap");
.shift-root {
    --shift-bg: #07080c;
    --shift-side: #050609;
    --shift-card: #0e1017;
    --shift-input: #08090e;
    --shift-border: rgba(255, 255, 255, 0.08);
    --shift-border-strong: rgba(88, 101, 242, 0.42);
    --shift-text: #e2e4ec;
    --shift-muted: #8b90a0;
    --shift-head: #ffffff;
    --shift-brand: #5865f2;
    --shift-pink: #ff73fa;
    --shift-cyan: #38bdf8;
    --shift-green: #22c55e;
    --shift-danger: #ef4444;
    color: var(--shift-text);
    font-size: 14px;
}
.shift-root * { box-sizing: border-box; }

@keyframes shift-fade {
    from { opacity: 0; transform: translateY(6px); }
    to { opacity: 1; transform: none; }
}
@keyframes shift-holo {
    0% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
    100% { background-position: 0% 50%; }
}
@keyframes shift-pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.45); }
    50% { box-shadow: 0 0 0 5px rgba(34, 197, 94, 0); }
}
.shift-anim { animation: shift-fade .22s cubic-bezier(.22, 1, .36, 1); }
@media (prefers-reduced-motion: reduce) {
    .shift-anim, .shift-holo-text, .shift-status-live::before { animation: none !important; }
}

/* ---------- Dashboard : cadre, menu, contenu ---------- */
.shift-shell {
    display: flex;
    width: min(1040px, 92vw);
    height: min(740px, 86vh);
    overflow: hidden;
    background: var(--shift-bg);
    border: 1px solid var(--shift-border);
    border-radius: 14px;
}
.shift-side {
    width: 220px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    padding: 22px 12px 14px;
    border-right: 1px solid var(--shift-border);
    background: var(--shift-side);
}
.shift-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 10px 18px;
    margin-bottom: 4px;
    border-bottom: 1px solid var(--shift-border);
    color: var(--shift-head);
    font-size: 16px;
    font-weight: 800;
    letter-spacing: .04em;
}
.shift-cat {
    padding: 18px 12px 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--shift-muted);
}
.shift-nav {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    margin-bottom: 3px;
    padding: 9px 12px;
    border: 1px solid transparent;
    border-radius: 9px;
    background: transparent;
    color: var(--shift-muted);
    font-size: 14px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    transition: background .16s ease, color .16s ease, border-color .16s ease, transform .12s ease;
}
.shift-nav:hover {
    background: rgba(255, 255, 255, 0.04);
    color: var(--shift-text);
}
.shift-nav.active {
    background: rgba(88, 101, 242, 0.14);
    border-color: rgba(88, 101, 242, 0.32);
    color: var(--shift-head);
    font-weight: 600;
}
.shift-nav.active::before {
    content: "";
    position: absolute;
    left: 0;
    top: 8px;
    bottom: 8px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--shift-brand);
    box-shadow: 0 0 10px var(--shift-brand);
}
.shift-nav-tag {
    margin-left: auto;
    padding: 1px 7px;
    border-radius: 999px;
    background: rgba(88, 101, 242, 0.2);
    color: #b7beff;
    font-size: 11px;
    font-weight: 700;
}
.shift-side-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 8px 0;
    border-top: 1px solid var(--shift-border);
    color: var(--shift-muted);
    font-size: 12px;
}

.shift-main {
    position: relative;
    flex: 1;
    min-width: 0;
    background:
        radial-gradient(600px 280px at 85% -10%, rgba(88, 101, 242, 0.12), transparent 70%),
        var(--shift-bg);
}
.shift-scroll {
    height: 100%;
    overflow-y: auto;
    padding: 36px 72px 32px 36px;
    scrollbar-width: thin;
    scrollbar-color: rgba(255,255,255,.12) transparent;
}
.shift-close {
    position: absolute;
    top: 24px;
    right: 22px;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    color: var(--shift-muted);
}
.shift-close button {
    width: 34px;
    height: 34px;
    padding: 0;
    border: 1.5px solid var(--shift-border);
    border-radius: 50%;
    background: var(--shift-card);
    color: inherit;
    font-size: 20px;
    line-height: 1;
    cursor: pointer;
    transition: color .15s, border-color .15s, background .15s, transform .15s;
}
.shift-close button:hover {
    color: var(--shift-head);
    border-color: var(--shift-brand);
    background: rgba(88, 101, 242, 0.15);
    transform: rotate(90deg);
}
.shift-close span { font-size: 10px; font-weight: 700; letter-spacing: .06em; }

/* ---------- Accueil ---------- */
.shift-status {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    font-weight: 700;
    color: var(--c);
}
.shift-status::before {
    content: "";
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--c);
}
.shift-status-live::before { animation: shift-pulse 2s infinite; }
.shift-step { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
.shift-num {
    width: 26px;
    height: 26px;
    flex-shrink: 0;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(88, 101, 242, 0.18);
    border: 1px solid rgba(88, 101, 242, 0.35);
    color: #c5cbff;
    font-size: 12px;
    font-weight: 700;
}

/* ---------- Aperçu de profil / serveur ---------- */
.shift-split { display: flex; gap: 26px; align-items: flex-start; flex-wrap: wrap; }
.shift-profile {
    width: 300px;
    flex-shrink: 0;
    overflow: hidden;
    border-radius: 14px;
    border: 1px solid var(--shift-border);
    background: var(--shift-card);
    box-shadow: 0 12px 30px rgba(0, 0, 0, .45);
    transition: border-color .2s, box-shadow .2s;
}
.shift-profile-banner {
    height: 106px;
    background-color: var(--shift-brand);
    background-size: cover;
    background-position: center;
}
.shift-profile-avatar {
    position: relative;
    width: 80px;
    height: 80px;
    margin: -42px 0 0 16px;
    border-radius: 50%;
    border: 6px solid var(--shift-card);
    background: var(--shift-input) center / cover;
}
.shift-server-avatar {
    position: relative;
    width: 72px;
    height: 72px;
    margin: -36px 0 0 16px;
    border-radius: 18px;
    border: 5px solid var(--shift-card);
    background: var(--shift-input) center / cover;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    font-weight: 800;
    color: var(--shift-head);
}

/* ---------- Champs & boutons ---------- */
.shift-label {
    display: flex;
    justify-content: space-between;
    margin-bottom: 6px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .06em;
    text-transform: uppercase;
    color: var(--shift-muted);
}
.shift-field { margin-bottom: 16px; }
.shift-hint { margin-top: 6px; font-size: 12px; color: var(--shift-muted); }
.shift-error { margin-top: 6px; font-size: 12px; color: #f87171; }

.shift-input {
    width: 100%;
    padding: 11px 14px;
    border-radius: 10px;
    border: 1px solid var(--shift-border);
    background: var(--shift-input);
    color: var(--shift-text);
    font-size: 14px;
    outline: none;
    transition: border-color .16s, box-shadow .16s;
}
.shift-input::placeholder { color: var(--shift-muted); opacity: .75; }
.shift-input:focus {
    border-color: var(--shift-brand);
    box-shadow: 0 0 0 3px rgba(88, 101, 242, 0.25);
}
.shift-input.invalid { border-color: var(--shift-danger); }

.shift-btn {
    padding: 10px 18px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 10px;
    background: var(--shift-brand);
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(88, 101, 242, 0.28);
    transition: filter .15s, transform .12s, opacity .15s, box-shadow .15s;
}
.shift-btn:hover:not(:disabled) {
    filter: brightness(1.12);
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(88, 101, 242, 0.38);
}
.shift-btn:active:not(:disabled) { transform: scale(.98); }
.shift-btn:disabled { opacity: .4; cursor: not-allowed; box-shadow: none; }
.shift-btn.ghost {
    background: rgba(255, 255, 255, 0.05);
    color: var(--shift-text);
    box-shadow: none;
}
.shift-btn.ghost:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.1);
    box-shadow: none;
}
.shift-btn.danger { background: var(--shift-danger); box-shadow: 0 4px 14px rgba(239, 68, 68, 0.25); }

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
    background: rgba(88, 101, 242, 0.15);
    color: var(--shift-head);
}

.shift-tile {
    width: 54px;
    height: 54px;
    border-radius: 14px;
    border: 2px solid transparent;
    background: var(--shift-card);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: transform .15s, border-color .15s, box-shadow .15s;
}
.shift-tile:hover { transform: translateY(-2px); border-color: var(--shift-border); }
.shift-tile img { width: 32px; height: 32px; border-radius: 6px; object-fit: contain; }
.shift-tile.active {
    border-color: var(--shift-brand);
    box-shadow: 0 0 0 3px rgba(88, 101, 242, 0.24);
}
.shift-tile.off img { opacity: .35; filter: grayscale(1); }
.shift-tile.over { border-color: var(--shift-brand); border-style: dashed; }
.shift-tile.add {
    border: 2px dashed var(--shift-border);
    background: transparent;
    color: var(--shift-muted);
    font-size: 26px;
}
.shift-tile.add.active { color: var(--shift-brand); border-color: var(--shift-brand); }

.shift-card {
    padding: 16px;
    border-radius: 14px;
    border: 1px solid var(--shift-border);
    background: var(--shift-card);
}
.shift-mock {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--shift-input);
    border: 1px solid var(--shift-border);
}
.shift-avatar { width: 28px; height: 28px; border-radius: 50%; background: var(--shift-brand); }

.shift-drop {
    padding: 18px;
    border: 1.5px dashed var(--shift-border);
    border-radius: 12px;
    background: var(--shift-input);
    text-align: center;
    color: var(--shift-muted);
    cursor: pointer;
    transition: border-color .15s, background .15s, color .15s;
}
.shift-drop:hover, .shift-drop.over {
    border-color: var(--shift-brand);
    color: var(--shift-head);
    background: rgba(88, 101, 242, 0.08);
}

.shift-switch {
    position: relative;
    flex-shrink: 0;
    width: 44px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 12px;
    background: #272a36;
    cursor: pointer;
    transition: background .18s ease, box-shadow .18s ease;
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
    transition: transform .18s cubic-bezier(.22, 1, .36, 1);
}
.shift-switch.on {
    background: var(--shift-brand);
    box-shadow: 0 0 12px rgba(88, 101, 242, 0.45);
}
.shift-switch.on::after { transform: translateX(20px); }

.shift-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.shift-chip {
    padding: 7px 14px;
    border-radius: 999px;
    border: 1.5px solid var(--shift-border);
    background: var(--shift-input);
    color: var(--shift-muted);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: all .15s;
}
.shift-chip:hover { color: var(--shift-head); border-color: rgba(255,255,255,.2); }
.shift-chip.on {
    color: var(--c);
    border-color: var(--c);
    background: color-mix(in srgb, var(--c) 16%, transparent);
}
.shift-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 9px;
    border-radius: 999px;
    border: 1px solid var(--c);
    color: var(--c);
    background: color-mix(in srgb, var(--c) 15%, transparent);
    font-size: 11px;
    font-weight: 800;
    letter-spacing: .04em;
    text-transform: uppercase;
}

.shift-check { display: flex; align-items: center; gap: 10px; padding: 6px 0; }
.shift-dotstatus { width: 8px; height: 8px; flex-shrink: 0; border-radius: 50%; }
.shift-textarea { min-height: 84px; resize: vertical; font-family: inherit; line-height: 1.4; }
.shift-profile-box {
    margin: 10px 12px 12px;
    padding: 12px;
    border-radius: 10px;
    background: var(--shift-input);
    border: 1px solid var(--shift-border);
}
.shift-profile-box.themed { background: rgba(0, 0, 0, .42); border-color: rgba(255,255,255,.12); color: #fff; }

.shift-brand-img { width: 28px; height: 28px; flex-shrink: 0; border-radius: 50%; object-fit: cover; border: 1px solid var(--shift-border-strong); }

/* ---------- Accueil ---------- */
.shift-home-head {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 18px 20px;
    margin-bottom: 24px;
    border-radius: 14px;
    border: 1px solid var(--shift-border);
    background: linear-gradient(135deg, rgba(88, 101, 242, 0.14), rgba(14, 16, 23, 0.96) 55%);
    flex-wrap: wrap;
}
.shift-home-logo { width: 58px; height: 58px; flex-shrink: 0; border-radius: 50%; object-fit: cover; border: 2px solid var(--shift-brand); }
.shift-ver {
    margin-left: 8px;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(88, 101, 242, 0.2);
    color: #c5cbff;
    font-size: 12px;
    font-weight: 700;
    vertical-align: middle;
}
.shift-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 26px; }
.shift-item {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 14px 16px;
    border: 1px solid var(--shift-border);
    border-radius: 12px;
    background: var(--shift-card);
    color: var(--shift-text);
    cursor: pointer;
    transition: background .15s, border-color .15s, transform .15s;
}
.shift-item:hover {
    background: #131622;
    border-color: var(--shift-border-strong);
    transform: translateX(3px);
}

/* ---------- Serveur Boost ---------- */
.shift-boost-hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 18px;
    margin-bottom: 16px;
    border-radius: 14px;
    border: 1px solid rgba(88, 101, 242, 0.35);
    background: linear-gradient(135deg, rgba(88, 101, 242, 0.18), rgba(255, 115, 250, 0.08) 60%, var(--shift-card));
}
.shift-subtabs {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    padding: 5px;
    margin-bottom: 16px;
    border-radius: 12px;
    border: 1px solid var(--shift-border);
    background: var(--shift-card);
}
.shift-subtab {
    flex: 1;
    min-width: 96px;
    padding: 8px 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--shift-muted);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: background .15s, color .15s;
}
.shift-subtab:hover { color: var(--shift-text); background: rgba(255, 255, 255, 0.04); }
.shift-subtab.on {
    background: var(--shift-brand);
    color: #fff;
    box-shadow: 0 2px 10px rgba(88, 101, 242, 0.35);
}
.shift-server-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 230px;
    overflow-y: auto;
    padding-right: 4px;
    scrollbar-width: thin;
    scrollbar-color: rgba(255,255,255,.12) transparent;
}
.shift-server-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 9px 12px;
    border-radius: 10px;
    border: 1px solid var(--shift-border);
    background: var(--shift-input);
    color: var(--shift-text);
    text-align: left;
    cursor: pointer;
    transition: border-color .15s, background .15s, transform .12s;
}
.shift-server-row:hover { background: #12141e; border-color: rgba(88, 101, 242, 0.35); }
.shift-server-row.on {
    border-color: var(--shift-brand);
    background: rgba(88, 101, 242, 0.14);
}
.shift-server-mini {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    border-radius: 10px;
    background: var(--shift-card) center / cover;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 700;
    color: var(--shift-head);
    overflow: hidden;
}
.shift-perk {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--shift-text);
    padding: 3px 0;
}
.shift-perk-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--shift-brand); box-shadow: 0 0 6px var(--shift-brand); flex-shrink: 0; }
.shift-tag-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1px 6px;
    border-radius: 5px;
    border: 1px solid rgba(88, 101, 242, 0.45);
    background: rgba(88, 101, 242, 0.18);
    color: #e6e8ff;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: .03em;
}
.shift-tag-chip img { width: 12px; height: 12px; border-radius: 3px; object-fit: cover; }
.shift-holo-text {
    background-image: linear-gradient(90deg, #a9c9ff, #ffbbec, #ffc3a0, #a9c9ff);
    background-size: 220% auto;
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    animation: shift-holo 3.5s linear infinite;
}

/* ---------- Nitro Profile ---------- */
.shift-section {
    padding: 18px;
    margin-bottom: 16px;
    border-radius: 14px;
    border: 1px solid var(--shift-border);
    background: var(--shift-card);
    transition: border-color .2s;
}
.shift-section:hover { border-color: rgba(255, 255, 255, 0.13); }
.shift-section-title { margin-bottom: 14px; font-size: 15px; font-weight: 700; color: var(--shift-head); }
.shift-fontgrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.shift-font {
    height: 46px;
    padding: 0 8px;
    border-radius: 10px;
    border: 1.5px solid var(--shift-border);
    background: var(--shift-input);
    color: var(--shift-head);
    font-size: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    cursor: pointer;
    transition: border-color .15s, transform .12s, background .15s;
}
.shift-font:hover { transform: translateY(-1px); border-color: rgba(255,255,255,.2); }
.shift-font.on { border-color: var(--shift-brand); background: rgba(88, 101, 242, 0.14); }
.shift-swatches { display: flex; flex-wrap: wrap; gap: 8px; }
.shift-swatch {
    position: relative;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 2px solid rgba(255, 255, 255, 0.14);
    border-radius: 50%;
    cursor: pointer;
    transition: transform .12s, border-color .12s, box-shadow .12s;
}
.shift-swatch:hover { transform: scale(1.1); }
.shift-swatch.on {
    border-color: var(--shift-head);
    box-shadow: 0 0 0 2px var(--shift-card), 0 0 0 4px var(--shift-brand);
}
.shift-swatch.custom, .shift-swatch.none {
    background: var(--shift-input);
    color: var(--shift-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    line-height: 1;
}
.shift-colorfield + .shift-colorfield { margin-top: 14px; }
.shift-picker {
    margin-top: 12px;
    padding: 12px;
    width: 260px;
    max-width: 100%;
    border-radius: 12px;
    border: 1px solid var(--shift-border);
    background: var(--shift-input);
}
.shift-sv {
    position: relative;
    width: 100%;
    height: 150px;
    border-radius: 8px;
    cursor: crosshair;
    touch-action: none;
    background-image: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent);
}
.shift-sv-dot {
    position: absolute;
    width: 14px;
    height: 14px;
    margin: -7px 0 0 -7px;
    border-radius: 50%;
    border: 2px solid #fff;
    box-shadow: 0 0 0 1px rgba(0,0,0,.5);
    pointer-events: none;
}
.shift-hue {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 12px;
    margin: 12px 0;
    border-radius: 6px;
    outline: none;
    background: linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);
}
.shift-hue::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2px solid #fff;
    box-shadow: 0 0 0 1px rgba(0,0,0,.5);
    background: transparent;
    cursor: pointer;
}
.shift-picker-row { display: flex; align-items: center; gap: 8px; }
.shift-picker-dot { width: 32px; height: 32px; flex-shrink: 0; border-radius: 8px; border: 1px solid var(--shift-border); }
.shift-savebar {
    position: sticky;
    bottom: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding: 12px 16px;
    margin-top: 8px;
    border-radius: 12px;
    border: 1px solid var(--shift-border-strong);
    background: rgba(10, 12, 18, 0.94);
    backdrop-filter: blur(8px);
    box-shadow: 0 8px 28px rgba(0, 0, 0, .55);
}
.shift-msg { display: flex; gap: 12px; padding: 12px; border-radius: 12px; background: var(--shift-card); border: 1px solid var(--shift-border); }
.shift-msg-avatar { width: 38px; height: 38px; flex-shrink: 0; border-radius: 50%; background: var(--shift-input) center / cover; }
.shift-badge-pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: 6px; background: rgba(0, 0, 0, .4); }
.shift-badge-pill img { width: 16px; height: 16px; border-radius: 3px; object-fit: contain; }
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

function PageHeader({ title, subtitle }: { title: string; subtitle: string; }) {
    return (
        <div style={{ marginBottom: 22 }}>
            <h2 style={{ margin: 0, fontSize: 22, color: "var(--shift-head)" }}>{title}</h2>
            <p className="shift-hint" style={{ margin: "6px 0 0", fontSize: 13.5 }}>{subtitle}</p>
        </div>
    );
}

function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void; }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={on}
            className={"shift-switch" + (on ? " on" : "")}
            onClick={() => onChange(!on)}
        />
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
// PAGE : BADGES — ÉDITEUR (colonne de droite)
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
            setImage(await makeSquareImage(file, IMAGE_SIZE));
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
                            width: 68,
                            height: 68,
                            flexShrink: 0,
                            borderRadius: 14,
                            overflow: "hidden",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: "var(--shift-input)",
                            border: "1px solid var(--shift-border)"
                        }}
                    >
                        {image
                            ? <img src={image} width={68} height={68} style={{ objectFit: "cover" }} />
                            : <span style={{ fontSize: 28, color: "var(--shift-muted)" }}>?</span>}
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
                        {isSafeLink(link) && (
                            <div className="shift-hint" style={{ marginTop: 4 }}>
                                Cliquer sur le badge redirige vers le lien ({LINK_DISCLAIMER})
                            </div>
                        )}
                    </div>
                </div>

                <div className="shift-label" style={{ margin: "16px 0 8px" }}>
                    <span>Aperçu sur ton profil (taille réelle 18 px)</span>
                </div>
                <div className="shift-mock">
                    <div className="shift-avatar" />
                    <span style={{ fontWeight: 600, color: "var(--shift-head)" }}>Toi</span>
                    {image && (
                        <img src={image} width={18} height={18} style={{ borderRadius: 4, objectFit: "contain" }} />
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
                hint={`Cliquer sur le badge redirige vers ce lien (${LINK_DISCLAIMER})`}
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
                <Switch on={enabled} onChange={setEnabled} />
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
                    <span className="shift-anim" style={{ color: "var(--shift-green)", fontWeight: 600 }}>
                        Enregistré ✓
                    </span>
                )}
            </div>
        </div>
    );
}

// ========================================
// PAGE : BADGES PERSO
// ========================================

function BadgesPage() {
    const badges = sanitize(settings.use(["library"]).library);
    const [selectedId, setSelectedId] = useState<string>(badges[0]?.id ?? "new");
    const [dragId, setDragId] = useState<string | null>(null);
    const [overId, setOverId] = useState<string | null>(null);

    const selected = badges.find(b => b.id === selectedId) ?? null;

    function commit(next: StoredBadge[]) {
        settings.store.library = next;
        schedulePush();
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
        <div>
            <PageHeader
                title="Badges perso"
                subtitle="Crée tes badges, glisse-dépose pour les réorganiser, sélectionne-en un pour le modifier."
            />

            <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "flex-start" }}>
                {/* Liste */}
                <div style={{ width: 220, flexShrink: 0 }}>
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

                    <p className="shift-hint" style={{ margin: "20px 0 0" }}>
                        Tes badges actifs sont visibles par les autres utilisateurs de SHIFT quand le partage est activé.
                    </p>
                </div>

                {/* Éditeur */}
                <div style={{ flex: 1, minWidth: 300 }}>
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

// ========================================
// PAGE : NITRO PROFILE
// ========================================

/** Rendu CSS du style de pseudonyme (aperçu). Discord applique ses propres polices en vrai. */
function nameCss(p: PublicProfile, fallback: string): React.CSSProperties {
    const font = NAME_FONTS.find(f => f.id === p.nameFontId);
    if (!font) return {};
    const cols = styleColors(p);
    const c1 = cols[0] ?? fallback;
    const c2 = cols[1] ?? c1;
    const base: React.CSSProperties = { fontFamily: font.css };
    const clip = { WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } as React.CSSProperties;
    switch (p.nameEffect) {
        case "gradient": return { ...base, ...clip, backgroundImage: `linear-gradient(90deg, ${c1}, ${c2})` };
        case "prism": return { ...base, ...clip, backgroundImage: `linear-gradient(90deg, ${(cols.length ? cols : ["#ff6b6b", "#ffd93d", "#6bff95", "#4dc3ff", "#c77dff"]).join(", ")})` };
        case "neon": return { ...base, color: c1, textShadow: `0 0 4px ${c1}, 0 0 10px ${c1}, 0 0 18px ${c1}` };
        case "toon": return { ...base, color: c1, WebkitTextStroke: "1.5px rgba(0,0,0,.6)", paintOrder: "stroke fill" } as React.CSSProperties;
        case "pop": return { ...base, color: c1, textShadow: "2px 2px 0 rgba(0,0,0,.55)" };
        case "gummy": return { ...base, color: c1, textShadow: `0 2px 0 rgba(0,0,0,.25), 0 0 10px color-mix(in srgb, ${c1} 60%, transparent)` };
        default: return { ...base, color: c1 };
    }
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode; }) {
    return (
        <div className="shift-section">
            <div className="shift-section-title">{title}</div>
            {hint && <div className="shift-hint" style={{ margin: "-8px 0 14px" }}>{hint}</div>}
            {children}
        </div>
    );
}

function DropZone({ label, hint, hasImage, onFile }: { label: string; hint: string; hasImage: boolean; onFile: (f: File) => void; }) {
    const [over, setOver] = useState(false);
    const ref = useRef<HTMLInputElement>(null);
    return (
        <>
            <div
                className={"shift-drop" + (over ? " over" : "")}
                onClick={() => ref.current?.click()}
                onDragOver={e => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={e => {
                    e.preventDefault();
                    setOver(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) onFile(f);
                }}
            >
                {hasImage ? "Clique ou dépose une image pour la remplacer" : label}
                <div className="shift-hint">{hint}</div>
            </div>
            <input
                ref={ref}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                style={{ display: "none" }}
                onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) onFile(f);
                    e.target.value = "";
                }}
            />
        </>
    );
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function hexToHsv(hex: string): [number, number, number] {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let h = 0;
    if (d) {
        if (max === r) h = ((g - b) / d) % 6;
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h = Math.round(h * 60);
        if (h < 0) h += 360;
    }
    return [h, max ? d / max : 0, max];
}

function hsvToHex(h: number, s: number, v: number): string {
    const f = (n: number) => {
        const k = (n + h / 60) % 6;
        return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    };
    return "#" + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

/** Sélecteur libre : carré saturation/luminosité, teinte, code hexadécimal et pipette. */
function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void; }) {
    const [hsv, setHsv] = useState<[number, number, number]>(() => hexToHsv(isHex(value) ? value : "#5865f2"));
    const [text, setText] = useState(isHex(value) ? value : "#5865f2");
    const squareRef = useRef<HTMLDivElement>(null);
    const hex = hsvToHex(hsv[0], hsv[1], hsv[2]);

    useEffect(() => {
        if (isHex(value) && value.toLowerCase() !== hex) {
            setHsv(hexToHsv(value));
            setText(value);
        }
    }, [value]);

    function commit(next: [number, number, number]) {
        setHsv(next);
        const h = hsvToHex(next[0], next[1], next[2]);
        setText(h);
        onChange(h);
    }

    function pick(e: React.PointerEvent<HTMLDivElement>) {
        const r = squareRef.current!.getBoundingClientRect();
        commit([hsv[0], clamp01((e.clientX - r.left) / r.width), 1 - clamp01((e.clientY - r.top) / r.height)]);
    }

    function typeHex(v: string) {
        setText(v);
        if (/^#?[0-9a-f]{6}$/i.test(v)) {
            const h = (v.startsWith("#") ? v : "#" + v).toLowerCase();
            setHsv(hexToHsv(h));
            onChange(h);
        }
    }

    async function eyedrop() {
        try {
            const res = await new (window as any).EyeDropper().open();
            if (isHex(res?.sRGBHex)) commit(hexToHsv(res.sRGBHex));
        } catch { /* annulé */ }
    }

    return (
        <div className="shift-picker">
            <div
                ref={squareRef}
                className="shift-sv"
                style={{ backgroundColor: `hsl(${hsv[0]} 100% 50%)` }}
                onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
                onPointerMove={e => { if (e.buttons === 1) pick(e); }}
            >
                <span className="shift-sv-dot" style={{ left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%`, background: hex }} />
            </div>
            <input
                className="shift-hue"
                type="range"
                min={0}
                max={360}
                value={hsv[0]}
                onChange={e => commit([+e.target.value, hsv[1], hsv[2]])}
            />
            <div className="shift-picker-row">
                <div className="shift-picker-dot" style={{ background: hex }} />
                <input
                    className="shift-input"
                    value={text}
                    maxLength={7}
                    spellCheck={false}
                    onChange={e => typeHex(e.target.value)}
                />
                {"EyeDropper" in window && (
                    <button type="button" className="shift-btn ghost" title="Prendre une couleur à l'écran" onClick={eyedrop}>
                        Pipette
                    </button>
                )}
            </div>
        </div>
    );
}

/** Une couleur : pastilles prédéfinies + couleur libre (comme dans l'éditeur de profil de Discord). */
function ColorField({ label, value, onChange, allowNone }: {
    label?: string;
    value: string;
    onChange: (v: string) => void;
    allowNone?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const lower = (value || "").toLowerCase();
    const custom = isHex(value) && !COLOR_PRESETS.includes(lower);
    return (
        <div className="shift-colorfield">
            {label && <div className="shift-hint" style={{ margin: "0 0 6px" }}>{label}</div>}
            <div className="shift-swatches">
                {allowNone && (
                    <button
                        type="button"
                        className={"shift-swatch none" + (!value ? " on" : "")}
                        title="Couleur par défaut"
                        onClick={() => onChange("")}
                    >
                        ∅
                    </button>
                )}
                {COLOR_PRESETS.map(c => (
                    <button
                        key={c}
                        type="button"
                        aria-label={c}
                        className={"shift-swatch" + (lower === c ? " on" : "")}
                        style={{ background: c }}
                        onClick={() => onChange(c)}
                    />
                ))}
                <button
                    type="button"
                    className={"shift-swatch custom" + (custom || open ? " on" : "")}
                    style={custom ? { background: value } : undefined}
                    title="Couleur personnalisée"
                    onClick={() => setOpen(o => !o)}
                >
                    {custom ? "" : "+"}
                </button>
            </div>
            {open && <ColorPicker value={value} onChange={onChange} />}
        </div>
    );
}

function NitroPage() {
    const { nitro, library } = settings.use(["nitro", "library"]);
    const stored = sanitizeNitro(nitro);
    const badges = sanitize(library).filter(b => b.enabled);
    const me = UserStore.getCurrentUser() as any;

    const [draft, setDraft] = useState<NitroProfile>(stored);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState("");

    function set<K extends keyof NitroProfile>(key: K, value: NitroProfile[K]) {
        setDraft(d => ({ ...d, [key]: value }));
    }

    function setTheme(which: "themePrimary" | "themeAccent", value: string) {
        setDraft(d => ({ ...d, themePrimary: d.themePrimary || value, themeAccent: d.themeAccent || value, [which]: value }));
    }

    function setNameColor(index: number, value: string) {
        setDraft(d => {
            const arr = [...d.nameColors];
            while (arr.length <= index) arr.push("");
            arr[index] = value;
            if (value) for (let i = 0; i < index; i++) if (!arr[i]) arr[i] = value;
            return { ...d, nameColors: arr };
        });
    }

    async function importImage(kind: "bannerImage" | "avatarImage", file: File) {
        setError("");
        try {
            set(kind, kind === "bannerImage" ? await makeBannerImage(file) : await makeSquareImage(file, 256, 700000));
        } catch (e: any) {
            setError(String(e?.message ?? e));
        }
    }

    function save() {
        const next: NitroProfile = {
            ...draft,
            displayName: draft.displayName.trim(),
            bio: draft.bio.trim(),
            pronouns: draft.pronouns.trim()
        };
        settings.store.nitro = next;
        setDraft(next);
        syncProfiles();
        pushMyProfile(stored.share || next.share);
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    }

    const dirty = JSON.stringify(draft) !== JSON.stringify(stored);
    const themed = isHex(draft.themePrimary) && isHex(draft.themeAccent);
    const styled = draft.nameFontId > 0;
    const needed = NAME_EFFECTS[draft.nameEffect].colors;
    const shownName = draft.displayName.trim() || realNameOf(me);
    const avatar = draft.avatarImage || avatarOf(me);
    const nameStyle = nameCss(draft, themed ? "#ffffff" : "var(--shift-head)");

    return (
        <div>
            <PageHeader
                title="Nitro Profile"
                subtitle="Style du pseudonyme, thème, bannière, avatar animé, à propos de moi et pronoms."
            />
            {saved && (
                <div className="shift-anim" style={{ margin: "-10px 0 14px", color: "var(--shift-green)", fontWeight: 600 }}>
                    Enregistré ✓
                </div>
            )}

            <div className="shift-split">
                {/* Aperçu */}
                <div style={{ position: "sticky", top: 0, width: 300, flexShrink: 0 }}>
                    <div className="shift-label"><span>Aperçu du profil</span></div>
                    <div
                        className="shift-profile"
                        style={{
                            opacity: draft.enabled ? 1 : 0.6,
                            ...(themed ? { background: `linear-gradient(180deg, ${draft.themePrimary}, ${draft.themeAccent})`, border: "none" } : {})
                        }}
                    >
                        <div
                            className="shift-profile-banner"
                            style={{
                                ...(draft.bannerImage ? { backgroundImage: `url(${draft.bannerImage})` } : {}),
                                ...(!draft.bannerImage && themed ? { backgroundColor: draft.themePrimary } : {})
                            }}
                        />
                        <div
                            className="shift-profile-avatar"
                            style={{
                                ...(avatar ? { backgroundImage: `url(${avatar})` } : {}),
                                borderColor: themed ? draft.themePrimary : "var(--shift-card)"
                            }}
                        />
                        <div className={"shift-profile-box" + (themed ? " themed" : "")}>
                            <div
                                style={{
                                    fontSize: 22,
                                    fontWeight: 700,
                                    color: themed ? "#fff" : "var(--shift-head)",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    ...nameStyle
                                }}
                            >
                                {shownName}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 14 }}>
                                <span style={{ opacity: 0.8 }}>
                                    {me?.username ?? "ton_pseudo"}{draft.pronouns.trim() ? ` • ${draft.pronouns.trim()}` : ""}
                                </span>
                                {badges.length > 0 && (
                                    <span className="shift-badge-pill">
                                        {badges.slice(0, 6).map(b => <img key={b.id} src={b.image} title={b.name} />)}
                                    </span>
                                )}
                            </div>
                            {draft.bio.trim() && (
                                <>
                                    <div className="shift-label" style={{ margin: "12px 0 4px", color: "inherit", opacity: 0.8 }}>
                                        <span>À propos de moi</span>
                                    </div>
                                    <div style={{ fontSize: 14, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{draft.bio.trim()}</div>
                                </>
                            )}
                        </div>
                    </div>
                    {!draft.enabled && <div className="shift-hint">Nitro Profile est désactivé : rien n'est appliqué.</div>}

                    <div className="shift-label" style={{ marginTop: 18 }}><span>Dans une conversation</span></div>
                    <div className="shift-msg">
                        <div className="shift-msg-avatar" style={avatar ? { backgroundImage: `url(${avatar})` } : undefined} />
                        <div style={{ minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                                <span style={{ fontWeight: 600, color: "var(--shift-head)", ...(styled ? nameStyle : {}) }}>{shownName}</span>
                                <span className="shift-hint" style={{ margin: 0 }}>08:52</span>
                            </div>
                            <div>quelqu'un lit ça ?</div>
                        </div>
                    </div>
                    <div className="shift-hint">
                        Comme sur Discord, le style du pseudonyme ne s'affiche pas dans les serveurs.
                    </div>
                </div>

                {/* Réglages */}
                <div style={{ flex: 1, minWidth: 300 }}>
                    <div
                        className="shift-section"
                        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}
                    >
                        <div>
                            <div style={{ fontWeight: 600, color: "var(--shift-head)" }}>Activer Nitro Profile</div>
                            <div className="shift-hint" style={{ marginTop: 2 }}>
                                Désactivé, tes réglages restent enregistrés mais ne sont plus appliqués.
                            </div>
                        </div>
                        <Switch on={draft.enabled} onChange={v => set("enabled", v)} />
                    </div>

                    <Section title="Identité">
                        <Field
                            label="Pseudo d'affichage"
                            value={draft.displayName}
                            onChange={v => set("displayName", v)}
                            placeholder={realNameOf(me)}
                            maxLength={32}
                            hint="Laisse vide pour garder ton pseudo habituel."
                        />
                        <Field
                            label="Pronoms"
                            value={draft.pronouns}
                            onChange={v => set("pronouns", v)}
                            placeholder="il/lui, elle/elle…"
                            maxLength={40}
                        />
                        <div className="shift-field" style={{ marginBottom: 0 }}>
                            <div className="shift-label"><span>À propos de moi</span><span>{draft.bio.length}/190</span></div>
                            <textarea
                                className="shift-input shift-textarea"
                                value={draft.bio}
                                maxLength={190}
                                placeholder="Parle un peu de toi…"
                                onChange={e => set("bio", e.target.value)}
                            />
                        </div>
                    </Section>

                    <Section title="Style du pseudonyme" hint="Les mêmes réglages que Discord : police, effet, puis couleurs.">
                        <div className="shift-label"><span>Police</span></div>
                        <div className="shift-fontgrid" style={{ marginBottom: 16 }}>
                            {NAME_FONTS.map(f => (
                                <button
                                    key={f.id}
                                    type="button"
                                    title={f.label}
                                    className={"shift-font" + (draft.nameFontId === f.id ? " on" : "")}
                                    style={{ fontFamily: f.css }}
                                    onClick={() => set("nameFontId", draft.nameFontId === f.id ? 0 : f.id)}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        <div style={{ opacity: styled ? 1 : 0.45, pointerEvents: styled ? "auto" : "none" }}>
                            <div className="shift-label"><span>Effet</span></div>
                            <div className="shift-chips" style={{ marginBottom: 16 }}>
                                {EFFECT_KEYS.map(k => (
                                    <button
                                        key={k}
                                        type="button"
                                        className={"shift-chip" + (draft.nameEffect === k ? " on" : "")}
                                        style={{ "--c": "var(--shift-brand)" } as React.CSSProperties}
                                        onClick={() => set("nameEffect", k)}
                                    >
                                        {NAME_EFFECTS[k].label}
                                    </button>
                                ))}
                            </div>

                            <div className="shift-label">
                                <span>{needed > 1 ? `Couleurs (${needed})` : "Couleur"}</span>
                            </div>
                            {Array.from({ length: needed }, (_, i) => (
                                <ColorField
                                    key={draft.nameEffect + i}
                                    label={needed > 1 ? `Couleur ${i + 1}` : undefined}
                                    value={draft.nameColors[i] ?? ""}
                                    onChange={v => setNameColor(i, v)}
                                    allowNone={draft.nameEffect === "solid"}
                                />
                            ))}
                        </div>
                        {!styled && <div className="shift-hint">Choisis d'abord une police pour activer les effets.</div>}
                        {styled && (
                            <button className="shift-btn ghost" style={{ marginTop: 14 }} onClick={() => setDraft(d => ({ ...d, nameFontId: 0, nameEffect: "solid", nameColors: [] }))}>
                                Retirer le style
                            </button>
                        )}
                    </Section>

                    <Section title="Thème et bannière">
                        <div className="shift-label"><span>Thème de profil</span></div>
                        <div style={{ marginBottom: 18 }}>
                            <ColorField label="Principale" value={draft.themePrimary} onChange={v => setTheme("themePrimary", v)} />
                            <ColorField label="Accent" value={draft.themeAccent} onChange={v => setTheme("themeAccent", v)} />
                            {(draft.themePrimary || draft.themeAccent) && (
                                <button className="shift-btn ghost" style={{ marginTop: 14 }} onClick={() => setDraft(d => ({ ...d, themePrimary: "", themeAccent: "" }))}>
                                    Retirer le thème
                                </button>
                            )}
                        </div>

                        <div className="shift-label"><span>Bannière de profil</span></div>
                        <DropZone
                            label="Clique ou dépose une image ici"
                            hint="PNG, JPG, WebP ou GIF animé (900 Ko max)."
                            hasImage={!!draft.bannerImage}
                            onFile={f => importImage("bannerImage", f)}
                        />
                        {draft.bannerImage && (
                            <button className="shift-btn ghost" style={{ marginTop: 10 }} onClick={() => set("bannerImage", "")}>
                                Retirer la bannière
                            </button>
                        )}
                    </Section>

                    <Section title="Avatar animé">
                        <DropZone
                            label="Clique ou dépose une image ici"
                            hint="GIF animé conseillé (700 Ko max). Les autres formats sont recadrés en carré."
                            hasImage={!!draft.avatarImage}
                            onFile={f => importImage("avatarImage", f)}
                        />
                        {draft.avatarImage && (
                            <button className="shift-btn ghost" style={{ marginTop: 10 }} onClick={() => set("avatarImage", "")}>
                                Retirer l'avatar
                            </button>
                        )}
                    </Section>

                    {error && <div className="shift-error" style={{ marginBottom: 12 }}>{error}</div>}

                    <p className="shift-hint">
                        {stored.share
                            ? "Ton profil est partagé : les autres utilisateurs de SHIFT le voient."
                            : "Pour l'instant, c'est visible uniquement par toi. Active le partage dans « Profils partagés »."}
                    </p>

                    {dirty && (
                        <div className="shift-savebar shift-anim">
                            <span style={{ fontWeight: 600, color: "var(--shift-head)" }}>Tu as des modifications non enregistrées</span>
                            <div style={{ display: "flex", gap: 8 }}>
                                <button className="shift-btn ghost" onClick={() => setDraft(stored)}>Annuler</button>
                                <button className="shift-btn" onClick={save}>Enregistrer</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// ========================================
// PAGE : SERVEUR BOOST
// ========================================

type BoostTab = "server" | "look" | "tag" | "roles";

function guildInitials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w[0]?.toUpperCase() ?? "")
        .join("") || "?";
}

function BoostPage() {
    const stored = sanitizeBoost(settings.use(["boost"]).boost);
    const nitroStored = sanitizeNitro(settings.use(["nitro"]).nitro);
    const me = UserStore.getCurrentUser() as any;
    const guilds = listUserGuilds();

    const [draft, setDraft] = useState<ServerBoostConfig>(stored);
    const [tab, setTab] = useState<BoostTab>("server");
    const [search, setSearch] = useState("");
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState("");

    const selectedGuild = guilds.find(g => g.id === draft.guildId) ?? null;
    const roles = listGuildRoles(draft.guildId);
    const selectedRole = roles.find(r => r.id === draft.roleId) ?? null;

    const filteredGuilds = search.trim()
        ? guilds.filter(g => g.name.toLowerCase().includes(search.trim().toLowerCase()) || g.id.includes(search.trim()))
        : guilds;

    const remoteBoosters = draft.guildId
        ? Object.values(remoteProfiles).filter(r => r.boost?.guildId === draft.guildId).length
        : 0;
    const totalShiftBoosts = remoteBoosters + (draft.enabled && draft.guildId ? 1 : 0);

    function set<K extends keyof ServerBoostConfig>(key: K, value: ServerBoostConfig[K]) {
        setDraft(d => ({ ...d, [key]: value }));
    }

    async function importAsset(kind: "bannerImage" | "iconImage" | "tagIcon" | "roleIcon", file: File) {
        setError("");
        try {
            if (kind === "bannerImage") set("bannerImage", await makeBannerImage(file));
            else if (kind === "iconImage") set("iconImage", await makeSquareImage(file, 256, 700000));
            else set(kind, await makeSquareImage(file, 64, 180000));
        } catch (e: any) {
            setError(String(e?.message ?? e));
        }
    }

    function save() {
        const next: ServerBoostConfig = {
            ...draft,
            enabled: draft.enabled && isId(draft.guildId),
            guildId: isId(draft.guildId) ? draft.guildId : "",
            tagText: draft.tagText.trim().slice(0, 4)
        };
        settings.store.boost = next;
        setDraft(next);
        syncGuildBoosts();
        pushMyProfile(true);
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    }

    const dirty = JSON.stringify(draft) !== JSON.stringify(stored);
    const previewBanner = draft.bannerImage || selectedGuild?.bannerUrl || "";
    const previewIcon = draft.iconImage || selectedGuild?.iconUrl || "";
    const usedSlots = draft.enabled && draft.guildId ? 1 : 0;
    const myName = (nitroStored.enabled && nitroStored.displayName.trim()) || realNameOf(me);
    const myAvatar = (nitroStored.enabled && nitroStored.avatarImage) || avatarOf(me);
    const tagPreviewIcon = draft.tagIcon || previewIcon;

    const rolePreviewStyle: React.CSSProperties = !draft.roleStyleEnabled
        ? { color: "var(--shift-head)" }
        : draft.roleMode === "holographic"
            ? {}
            : {
                backgroundImage: `linear-gradient(90deg, ${draft.roleColor1}, ${draft.roleColor2})`,
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent"
            };

    return (
        <div>
            <PageHeader
                title="Serveur Boost"
                subtitle="Débloque tous les avantages serveur boost (Niveau 3, rôles dégradés, tag, bannière, icône animée) sur 1 serveur par compte, visibles par tous les utilisateurs SHIFT."
            />
            {saved && (
                <div className="shift-anim" style={{ margin: "-10px 0 14px", color: "var(--shift-green)", fontWeight: 600 }}>
                    Enregistré ✓
                </div>
            )}

            {/* Barre de statut principale */}
            <div className="shift-boost-hero">
                <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontWeight: 700, fontSize: 15, color: "var(--shift-head)" }}>
                            {selectedGuild ? selectedGuild.name : "Aucun serveur boosté"}
                        </span>
                        <span className="shift-pill" style={{ "--c": usedSlots ? "var(--shift-pink)" : "var(--shift-brand)" } as React.CSSProperties}>
                            {usedSlots}/1 boost utilisé
                        </span>
                    </div>
                    <div className="shift-hint" style={{ marginTop: 4 }}>
                        Limite de 1 serveur par compte • Synchronisé automatiquement avec tous les utilisateurs de SHIFT.
                    </div>
                </div>
                <Switch on={draft.enabled} onChange={v => set("enabled", v)} />
            </div>

            <div className="shift-split">
                {/* Colonne gauche : Aperçu complet (serveur + aperçu en salon) */}
                <div style={{ position: "sticky", top: 0, width: 300, flexShrink: 0 }}>
                    <div className="shift-label"><span>Aperçu du serveur</span></div>
                    <div
                        className="shift-profile"
                        style={{
                            opacity: draft.enabled && draft.guildId ? 1 : 0.65,
                            borderColor: draft.enabled && draft.guildId ? "rgba(88, 101, 242, 0.35)" : undefined
                        }}
                    >
                        <div
                            className="shift-profile-banner"
                            style={{
                                ...(previewBanner
                                    ? { backgroundImage: `url(${previewBanner})` }
                                    : { background: "linear-gradient(135deg, #0b0d14, #5865f2 65%, #ff73fa)" })
                            }}
                        />
                        <div
                            className="shift-server-avatar"
                            style={previewIcon ? { backgroundImage: `url(${previewIcon})` } : undefined}
                        >
                            {!previewIcon && (selectedGuild ? guildInitials(selectedGuild.name) : "S")}
                        </div>
                        <div className="shift-profile-box">
                            <div
                                style={{
                                    fontSize: 17,
                                    fontWeight: 700,
                                    color: "var(--shift-head)",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap"
                                }}
                            >
                                {selectedGuild?.name ?? (draft.guildId ? `Serveur ${draft.guildId}` : "Choisis un serveur")}
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                                <span className="shift-pill" style={{ "--c": "#ff73fa" } as React.CSSProperties}>
                                    Niveau 3
                                </span>
                                <span className="shift-hint" style={{ margin: 0 }}>
                                    {totalShiftBoosts} boost(s) SHIFT
                                </span>
                            </div>

                            <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--shift-border)" }}>
                                {BOOST_PERKS.map(perk => (
                                    <div key={perk} className="shift-perk">
                                        <span className="shift-perk-dot" />
                                        <span>{perk}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="shift-label" style={{ marginTop: 18 }}><span>Aperçu en salon (Tag & Rôle)</span></div>
                    <div className="shift-msg">
                        <div className="shift-msg-avatar" style={myAvatar ? { backgroundImage: `url(${myAvatar})` } : undefined} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                <span
                                    className={draft.roleStyleEnabled && draft.roleMode === "holographic" ? "shift-holo-text" : undefined}
                                    style={{ fontWeight: 700, ...rolePreviewStyle }}
                                >
                                    {myName}
                                </span>
                                {draft.roleStyleEnabled && draft.roleIcon && (
                                    <img src={draft.roleIcon} width={15} height={15} style={{ borderRadius: 3, objectFit: "cover" }} alt="" />
                                )}
                                {draft.tagText.trim() && (
                                    <span className="shift-tag-chip">
                                        {tagPreviewIcon && <img src={tagPreviewIcon} alt="" />}
                                        <span>{draft.tagText.trim()}</span>
                                    </span>
                                )}
                            </div>
                            <div style={{ marginTop: 3, fontSize: 13, color: "var(--shift-text)" }}>
                                {selectedRole ? `Rôle : ${selectedRole.name}` : "Voici le rendu dans le serveur boosté !"}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Colonne droite : Sous-onglets clairs */}
                <div style={{ flex: 1, minWidth: 300 }}>
                    <div className="shift-subtabs">
                        {(
                            [
                                ["server", "Serveur"],
                                ["look", "Apparence"],
                                ["tag", "Tag"],
                                ["roles", "Rôles dégradés"]
                            ] as [BoostTab, string][]
                        ).map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                className={"shift-subtab" + (tab === id ? " on" : "")}
                                onClick={() => setTab(id)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <div key={tab} className="shift-anim">
                        {tab === "server" && (
                            <Section
                                title="Choisir le serveur à booster (1 max)"
                                hint="Sélectionner un autre serveur transfère automatiquement ton unique slot de boost."
                            >
                                <input
                                    className="shift-input"
                                    style={{ marginBottom: 12 }}
                                    type="text"
                                    value={search}
                                    placeholder="Rechercher un serveur par nom ou ID…"
                                    onChange={e => setSearch(e.target.value)}
                                />

                                <div className="shift-server-list">
                                    {filteredGuilds.map(g => {
                                        const active = draft.guildId === g.id;
                                        return (
                                            <button
                                                key={g.id}
                                                type="button"
                                                className={"shift-server-row" + (active ? " on" : "")}
                                                onClick={() => setDraft(d => ({ ...d, guildId: g.id, enabled: true, roleId: d.guildId === g.id ? d.roleId : "" }))}
                                            >
                                                <div
                                                    className="shift-server-mini"
                                                    style={g.iconUrl ? { backgroundImage: `url(${g.iconUrl})` } : undefined}
                                                >
                                                    {!g.iconUrl && guildInitials(g.name)}
                                                </div>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div
                                                        style={{
                                                            fontWeight: 600,
                                                            color: "var(--shift-head)",
                                                            overflow: "hidden",
                                                            textOverflow: "ellipsis",
                                                            whiteSpace: "nowrap"
                                                        }}
                                                    >
                                                        {g.name}
                                                    </div>
                                                    <div className="shift-hint" style={{ margin: 0 }}>
                                                        Niveau réel : {g.realTier} • {g.realCount} boost(s)
                                                    </div>
                                                </div>
                                                {active && (
                                                    <span className="shift-pill" style={{ "--c": "var(--shift-brand)" } as React.CSSProperties}>
                                                        Boosté
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                    {filteredGuilds.length === 0 && (
                                        <div className="shift-hint" style={{ padding: "8px 4px" }}>
                                            Aucun serveur trouvé.
                                        </div>
                                    )}
                                </div>

                                {draft.guildId && (
                                    <button
                                        type="button"
                                        className="shift-btn ghost"
                                        style={{ marginTop: 12 }}
                                        onClick={() => setDraft(d => ({ ...d, enabled: false, guildId: "", roleId: "" }))}
                                    >
                                        Retirer le boost de ce serveur
                                    </button>
                                )}
                            </Section>
                        )}

                        {tab === "look" && (
                            <Section
                                title="Bannière & Icône du serveur"
                                hint="Visibles par toutes les personnes utilisant SHIFT dans ce serveur."
                            >
                                <div className="shift-label"><span>Bannière du serveur</span></div>
                                <DropZone
                                    label="Clique ou dépose une bannière ici"
                                    hint="PNG, JPG, WebP ou GIF animé (900 Ko max)."
                                    hasImage={!!draft.bannerImage}
                                    onFile={f => importAsset("bannerImage", f)}
                                />
                                {draft.bannerImage && (
                                    <button className="shift-btn ghost" style={{ marginTop: 10 }} onClick={() => set("bannerImage", "")}>
                                        Retirer la bannière
                                    </button>
                                )}

                                <div className="shift-label" style={{ marginTop: 18 }}><span>Icône animée du serveur</span></div>
                                <DropZone
                                    label="Clique ou dépose une icône ici"
                                    hint="GIF animé conseillé (700 Ko max). Les autres formats sont recadrés en carré."
                                    hasImage={!!draft.iconImage}
                                    onFile={f => importAsset("iconImage", f)}
                                />
                                {draft.iconImage && (
                                    <button className="shift-btn ghost" style={{ marginTop: 10 }} onClick={() => set("iconImage", "")}>
                                        Retirer l'icône
                                    </button>
                                )}
                            </Section>
                        )}

                        {tab === "tag" && (
                            <Section
                                title="Tag du serveur (Clan / Guild Tag)"
                                hint="Affiche un badge de 4 caractères max à côté de ton pseudo sur Discord pour toi et les utilisateurs SHIFT."
                            >
                                <Field
                                    label="Texte du tag (4 caractères max)"
                                    value={draft.tagText}
                                    onChange={v => set("tagText", v)}
                                    placeholder="SHFT"
                                    maxLength={4}
                                    hint="Laisse vide pour ne pas afficher de tag."
                                />

                                <div className="shift-label"><span>Icône du tag (optionnel)</span></div>
                                <DropZone
                                    label="Clique ou dépose une petite icône pour le tag"
                                    hint="PNG, JPG, WebP ou GIF (180 Ko max). Sans icône, l'icône du serveur est utilisée dans l'aperçu."
                                    hasImage={!!draft.tagIcon}
                                    onFile={f => importAsset("tagIcon", f)}
                                />
                                {draft.tagIcon && (
                                    <button className="shift-btn ghost" style={{ marginTop: 10 }} onClick={() => set("tagIcon", "")}>
                                        Retirer l'icône du tag
                                    </button>
                                )}
                            </Section>
                        )}

                        {tab === "roles" && (
                            <Section
                                title="Rôles dégradés & Holographiques"
                                hint="Applique un dégradé 2 couleurs, le style holographique animé et une icône de rôle côté client & SHIFT."
                            >
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 16 }}>
                                    <div>
                                        <div style={{ fontWeight: 600, color: "var(--shift-head)" }}>Activer le style de rôle</div>
                                        <div className="shift-hint" style={{ marginTop: 2 }}>
                                            Débloque ENHANCED_ROLE_COLORS et applique le style sur le rôle choisi.
                                        </div>
                                    </div>
                                    <Switch on={draft.roleStyleEnabled} onChange={v => set("roleStyleEnabled", v)} />
                                </div>

                                {!draft.guildId ? (
                                    <div className="shift-hint">Choisis d'abord un serveur dans l'onglet « Serveur ».</div>
                                ) : (
                                    <>
                                        <div className="shift-label"><span>Rôle ciblé</span></div>
                                        <div className="shift-server-list" style={{ maxHeight: 150, marginBottom: 16 }}>
                                            {roles.map(r => {
                                                const active = draft.roleId === r.id;
                                                return (
                                                    <button
                                                        key={r.id}
                                                        type="button"
                                                        className={"shift-server-row" + (active ? " on" : "")}
                                                        onClick={() => setDraft(d => ({ ...d, roleId: r.id, roleStyleEnabled: true }))}
                                                    >
                                                        <span
                                                            style={{
                                                                width: 12,
                                                                height: 12,
                                                                borderRadius: "50%",
                                                                background: r.colorHex,
                                                                flexShrink: 0
                                                            }}
                                                        />
                                                        <span style={{ flex: 1, fontWeight: 600, color: r.colorHex }}>{r.name}</span>
                                                        {active && (
                                                            <span className="shift-pill" style={{ "--c": "var(--shift-brand)" } as React.CSSProperties}>
                                                                Ciblé
                                                            </span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                            {roles.length === 0 && (
                                                <div className="shift-hint">Aucun rôle trouvé pour ce serveur.</div>
                                            )}
                                        </div>

                                        <div className="shift-label"><span>Style du rôle</span></div>
                                        <div className="shift-chips" style={{ marginBottom: 16 }}>
                                            <button
                                                type="button"
                                                className={"shift-chip" + (draft.roleMode === "gradient" ? " on" : "")}
                                                style={{ "--c": "var(--shift-brand)" } as React.CSSProperties}
                                                onClick={() => set("roleMode", "gradient")}
                                            >
                                                Dégradé (2 couleurs)
                                            </button>
                                            <button
                                                type="button"
                                                className={"shift-chip" + (draft.roleMode === "holographic" ? " on" : "")}
                                                style={{ "--c": "var(--shift-cyan)" } as React.CSSProperties}
                                                onClick={() => set("roleMode", "holographic")}
                                            >
                                                Holographique (animé)
                                            </button>
                                        </div>

                                        {draft.roleMode === "gradient" ? (
                                            <div style={{ marginBottom: 16 }}>
                                                <ColorField label="Couleur principale" value={draft.roleColor1} onChange={v => set("roleColor1", v)} />
                                                <ColorField label="Couleur secondaire" value={draft.roleColor2} onChange={v => set("roleColor2", v)} />
                                            </div>
                                        ) : (
                                            <div className="shift-hint" style={{ marginBottom: 16 }}>
                                                Le mode Holographique applique le dégradé irisé officiel de Discord (#a9c9ff → #ffbbec → #ffc3a0).
                                            </div>
                                        )}

                                        <div className="shift-label"><span>Icône du rôle (optionnel)</span></div>
                                        <DropZone
                                            label="Clique ou dépose une icône de rôle"
                                            hint="PNG, JPG, WebP ou GIF (180 Ko max)."
                                            hasImage={!!draft.roleIcon}
                                            onFile={f => importAsset("roleIcon", f)}
                                        />
                                        {draft.roleIcon && (
                                            <button className="shift-btn ghost" style={{ marginTop: 10 }} onClick={() => set("roleIcon", "")}>
                                                Retirer l'icône de rôle
                                            </button>
                                        )}
                                    </>
                                )}
                            </Section>
                        )}
                    </div>

                    {error && <div className="shift-error" style={{ marginBottom: 12 }}>{error}</div>}

                    {dirty && (
                        <div className="shift-savebar shift-anim">
                            <span style={{ fontWeight: 600, color: "var(--shift-head)" }}>Tu as des modifications non enregistrées</span>
                            <div style={{ display: "flex", gap: 8 }}>
                                <button className="shift-btn ghost" onClick={() => setDraft(stored)}>Annuler</button>
                                <button className="shift-btn" onClick={save}>Enregistrer</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

// ========================================
// PAGE : PROFILS PARTAGÉS (Supabase)
// ========================================

function AccountCard() {
    useSyncState(); // se rafraîchit à chaque synchronisation
    const me = UserStore.getCurrentUser() as any;
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const store = settings.store as any;

    const remoteIds = Object.keys(remoteProfiles);
    const lines = [
        `Compte actif : ${me?.username ?? "?"} (${me?.id ?? "?"})`,
        `Réglages liés à : ${store.activeOwner || "personne"}`,
        `Autres comptes mémorisés : ${Object.keys(store.vault ?? {}).length}`,
        `Profils d'autres utilisateurs SHIFT : ${remoteIds.length}`,
        ...remoteIds.slice(0, 30).map(id => {
            const r = remoteProfiles[id];
            return `  • ${id} — badges: ${r.badges.length}, boost: ${r.boost ? "oui" : "non"}, nom stylé: ${r.nameFontId > 0 ? "oui" : "non"}`;
        }),
        `Badges officiels (serveur) : ${officialState.ok ? "OK" : "ERREUR"} — ${officialState.message}`,
        `Badges officiels reçus : ${JSON.stringify(officialBadges)}`,
        `Badge officiel pour ce compte : ${(officialBadges[me?.id] ?? []).join(", ") || "aucun"}`,
        `Version de SHIFT : ${VERSION}`
    ];

    async function reset() {
        if (!confirm) {
            setConfirm(true);
            setTimeout(() => setConfirm(false), 3000);
            return;
        }
        setBusy(true);
        settings.store.nitro = { ...DEFAULT_NITRO };
        settings.store.boost = { ...DEFAULT_BOOST };
        settings.store.library = [];
        await pushMyProfile(true); // supprime la ligne en ligne de ce compte, si elle existe
        syncProfiles();
        syncGuildBoosts();
        setBusy(false);
        setConfirm(false);
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(lines.join("\n"));
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch { /* ignore */ }
    }

    return (
        <div className="shift-section">
            <div style={{ fontWeight: 600, color: "var(--shift-head)", marginBottom: 6 }}>Compte Discord</div>
            <div className="shift-hint" style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>
                Les réglages de SHIFT (badges, Nitro Profile, Serveur Boost, clé de synchronisation) sont maintenant
                propres à chaque compte Discord : un autre compte ouvert sur cet ordinateur repart de zéro.
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                <button className="shift-btn ghost" disabled={busy} onClick={reset}>
                    {confirm ? "Confirmer la réinitialisation ?" : "Réinitialiser ce compte"}
                </button>
                <button className="shift-btn ghost" onClick={copy}>{copied ? "Copié ✓" : "Copier le diagnostic"}</button>
            </div>
            <details style={{ marginTop: 12 }}>
                <summary style={{ cursor: "pointer", color: "var(--shift-muted)" }}>Diagnostic</summary>
                <pre style={{ margin: "8px 0 0", padding: 10, borderRadius: 8, background: "var(--shift-input)", color: "var(--shift-text)", fontSize: 12, overflow: "auto", userSelect: "text" }}>
                    {lines.join("\n")}
                </pre>
            </details>
        </div>
    );
}

function CommunityPage() {
    const sync = useSyncState();
    const nitro = sanitizeNitro(settings.use(["nitro"]).nitro);
    const [busy, setBusy] = useState(false);

    const color = sync.status === "ok" ? "var(--shift-green)" : sync.status === "error" ? "var(--shift-danger)" : "#80848e";
    const label = sync.status === "ok" ? "Connecté" : sync.status === "error" ? "Erreur" : "En attente";

    async function refresh() {
        setBusy(true);
        await pullProfiles(true);
        await pushMyProfile(false);
        setBusy(false);
    }

    function toggleShare(value: boolean) {
        settings.store.nitro = { ...nitro, share: value };
        pushMyProfile(true);
    }

    return (
        <div>
            <PageHeader
                title="Profils partagés"
                subtitle="Les utilisateurs de SHIFT voient les profils personnalisés et les serveurs boostés les uns des autres."
            />

            <div className="shift-section">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, color: "var(--shift-head)" }}>Synchronisation en ligne</div>
                        <div className="shift-hint" style={{ marginTop: 2, wordBreak: "break-word" }}>
                            {sync.message}
                            {sync.lastSync ? ` • ${new Date(sync.lastSync).toLocaleTimeString()}` : ""}
                            {sync.status === "ok" ? ` • ${sync.count} profil(s)` : ""}
                        </div>
                    </div>
                    <span className={"shift-status" + (sync.status === "ok" ? " shift-status-live" : "")} style={{ "--c": color } as React.CSSProperties}>{label}</span>
                </div>
                <button className="shift-btn ghost" style={{ marginTop: 12 }} disabled={busy} onClick={refresh}>
                    {busy ? "Synchronisation…" : "Synchroniser maintenant"}
                </button>
            </div>

            <div
                className="shift-section"
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}
            >
                <div>
                    <div style={{ fontWeight: 600, color: "var(--shift-head)" }}>Partager mon profil</div>
                    <div className="shift-hint" style={{ marginTop: 2 }}>
                        Envoie ton profil et tes badges aux autres utilisateurs de SHIFT. Désactivé, ton profil reste local.
                    </div>
                </div>
                <Switch on={nitro.share} onChange={toggleShare} />
            </div>

            <AccountCard />

            <div className="shift-section">
                <div style={{ fontWeight: 600, color: "var(--shift-head)", marginBottom: 6 }}>Ce qui est partagé</div>
                <div className="shift-hint" style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>
                    Quand le partage de profil est actif : ton identifiant Discord, ton pseudo d'affichage et son style,
                    ton avatar animé, ta bannière, ton thème, ton « à propos de moi », tes pronoms et tes badges perso actifs.
                    Quand Serveur Boost est activé : ton boost de serveur (1 serveur max par compte), sa bannière/icône SHIFT, son tag et le style dégradé/holographique du rôle choisi.
                </div>
            </div>
        </div>
    );
}

// ========================================
// PAGE : ACCUEIL
// ========================================

type PageKey = "home" | "badges" | "nitro" | "boost" | "community";

function HomePage({ go }: { go: (page: PageKey) => void; }) {
    const { library, nitro, boost } = settings.use(["library", "nitro", "boost"]);
    const sync = useSyncState();
    const badges = sanitize(library);
    const nitroState = sanitizeNitro(nitro);
    const boostState = sanitizeBoost(boost);
    const me = UserStore.getCurrentUser()?.id;
    const guildsCount = Object.keys((GuildStore as any).getGuilds?.() ?? {}).length;

    const features: { page: PageKey; title: string; desc: string; status: string; on: boolean; }[] = [
        {
            page: "badges",
            title: "Badges perso",
            desc: "Crée tes badges de profil (18 px) : image, rareté, description et lien cliquable.",
            status: `${badges.filter(b => b.enabled).length}/${badges.length} actif(s)`,
            on: badges.some(b => b.enabled)
        },
        {
            page: "nitro",
            title: "Nitro Profile",
            desc: "Pseudo stylé, thème, bannière, avatar animé, bio et pronoms.",
            status: nitroState.enabled ? "Activé" : "Désactivé",
            on: nitroState.enabled
        },
        {
            page: "boost",
            title: "Serveur Boost",
            desc: "Niveau 3, rôles dégradés/holographiques, tag de serveur et visuels sur 1 serveur par compte.",
            status: boostState.enabled && boostState.guildId ? "1/1 actif" : "Désactivé",
            on: !!(boostState.enabled && boostState.guildId)
        },
        {
            page: "community",
            title: "Profils partagés",
            desc: "Les utilisateurs de SHIFT voient ton profil et ton boost, et toi les leurs.",
            status: nitroState.share ? "Partagé" : sync.status === "ok" ? "Connecté" : "En attente",
            on: nitroState.share
        }
    ];

    const steps = [
        "Choisis une fonctionnalité ci-dessus ou dans le menu à gauche.",
        "Personnalise avec l'aperçu en direct, puis enregistre.",
        "Active le partage dans « Profils partagés » ou booste un serveur dans « Serveur Boost »."
    ];

    const checks = [
        { label: "Profil Discord détecté", ok: !!(me && (UserProfileStore as any).getUserProfile?.(me)), hint: "Ouvre ton profil une fois" },
        { label: "Serveurs Discord détectés", ok: guildsCount > 0, hint: "Connecte-toi à Discord" },
        { label: "Bannière : accroche active", ok: bannerCalls > 0, hint: "Ouvre un profil pour vérifier" },
        { label: "Style de pseudonyme : format reconnu", ok: !!detectStyleShape(), hint: "Ouvre le profil d'un membre Nitro stylé" },
        { label: "Connexion Supabase (native.ts)", ok: !!getNative(), hint: "Relance Discord après le build" }
    ];

    return (
        <div>
            <div className="shift-home-head">
                <img className="shift-home-logo" src={SHIFT_LOGO} alt="" />
                <div style={{ flex: 1, minWidth: 200 }}>
                    <h1 style={{ margin: 0, fontSize: 24, color: "var(--shift-head)" }}>
                        SHIFT<span className="shift-ver">v{VERSION}</span>
                    </h1>
                    <p style={{ margin: "4px 0 0", color: "var(--shift-muted)", lineHeight: 1.4 }}>
                        Personnalise ton profil Discord, booste un serveur et partage le tout avec les utilisateurs de SHIFT.
                    </p>
                </div>
                <button className="shift-btn" onClick={() => go("nitro")}>Personnaliser mon profil</button>
            </div>

            <div className="shift-label"><span>Fonctionnalités</span></div>
            <div className="shift-list">
                {features.map(f => (
                    <button key={f.page} className="shift-item" onClick={() => go(f.page)}>
                        <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                            <div style={{ fontWeight: 700, color: "var(--shift-head)" }}>{f.title}</div>
                            <div style={{ color: "var(--shift-muted)", fontSize: 13, marginTop: 2 }}>{f.desc}</div>
                        </div>
                        <span className={"shift-status" + (f.on ? " shift-status-live" : "")} style={{ "--c": f.on ? "var(--shift-green)" : "#80848e" } as React.CSSProperties}>
                            {f.status}
                        </span>
                    </button>
                ))}
            </div>

            <div className="shift-label"><span>Comment ça marche</span></div>
            <div className="shift-section" style={{ marginBottom: 26 }}>
                {steps.map((t, i) => (
                    <div key={i} className="shift-step" style={i === steps.length - 1 ? { marginBottom: 0 } : undefined}>
                        <div className="shift-num">{i + 1}</div>
                        <div style={{ paddingTop: 3, lineHeight: 1.4 }}>{t}</div>
                    </div>
                ))}
            </div>

            <div className="shift-label"><span>État de SHIFT</span></div>
            <div className="shift-section">
                {checks.map(c => (
                    <div key={c.label} className="shift-check">
                        <span className="shift-dotstatus" style={{ background: c.ok ? "var(--shift-green)" : "#80848e" }} />
                        <span>{c.label}</span>
                        {!c.ok && <span className="shift-hint" style={{ margin: "0 0 0 auto" }}>{c.hint}</span>}
                    </div>
                ))}
            </div>

            <p className="shift-hint" style={{ marginTop: 14 }}>
                SHIFT modifie uniquement l'affichage sur ton client et synchronise les visuels entre utilisateurs SHIFT. Rien n'est modifié sur les serveurs Discord.
            </p>
        </div>
    );
}

// ========================================
// DASHBOARD (fenêtre principale)
// ========================================

function Dashboard({ onClose }: { onClose: () => void; }) {
    const [page, setPage] = useState<PageKey>("home");

    const NavItem = ({ k, label, tag }: { k: PageKey; label: string; tag?: string; }) => (
        <button className={"shift-nav" + (page === k ? " active" : "")} onClick={() => setPage(k)}>
            <span>{label}</span>
            {tag && <span className="shift-nav-tag">{tag}</span>}
        </button>
    );

    return (
        <div className="shift-root shift-shell">
            <Styles />

            <nav className="shift-side">
                <div className="shift-brand">
                    <img className="shift-brand-img" src={SHIFT_LOGO} alt="" />
                    <span>SHIFT</span>
                </div>

                {NavItem({ k: "home", label: "Accueil" }) /* appelé comme fonction : garde le focus entre deux rendus */}

                <div className="shift-cat">Fonctionnalités</div>
                {NavItem({ k: "badges", label: "Badges perso" })}
                {NavItem({ k: "nitro", label: "Nitro Profile" })}
                {NavItem({ k: "boost", label: "Serveur Boost" })}

                <div className="shift-cat">Communauté</div>
                {NavItem({ k: "community", label: "Profils partagés" })}

                <div style={{ flex: 1 }} />
                <div className="shift-side-foot">
                    <span>v{VERSION}</span>
                    <GithubButton />
                </div>
            </nav>

            <main className="shift-main">
                <div className="shift-close">
                    <button aria-label="Fermer" title="Fermer" onClick={onClose}>×</button>
                    <span>ÉCHAP</span>
                </div>

                <div className="shift-scroll">
                    <div key={page} className="shift-anim">
                        {page === "home" && <HomePage go={setPage} />}
                        {page === "badges" && <BadgesPage />}
                        {page === "nitro" && <NitroPage />}
                        {page === "boost" && <BoostPage />}
                        {page === "community" && <CommunityPage />}
                    </div>
                </div>
            </main>
        </div>
    );
}

function openDashboard() {
    openModal(props => (
        <ModalRoot {...props} size={ModalSize.DYNAMIC}>
            <Dashboard onClose={props.onClose} />
        </ModalRoot>
    ));
}

// ========================================
// RÉGLAGES DU PLUGIN (engrenage)
// ========================================

function SettingsPanel() {
    const { library, nitro, boost } = settings.use(["library", "nitro", "boost"]);
    const badges = sanitize(library);
    const nitroState = sanitizeNitro(nitro);
    const boostState = sanitizeBoost(boost);
    return (
        <div className="shift-root">
            <Styles />
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <button className="shift-btn" onClick={openDashboard}>Ouvrir le Dashboard</button>
                <GithubButton />
                <span className="shift-hint" style={{ margin: 0 }}>
                    {badges.filter(b => b.enabled).length} badge(s) actif(s) • Nitro Profile {nitroState.enabled ? "activé" : "désactivé"} • Serveur Boost {boostState.enabled && boostState.guildId ? "1/1 actif" : "désactivé"}
                </span>
            </div>
        </div>
    );
}

// ========================================
// PLUGIN
// ========================================

const onProfileEvent = () => { setTimeout(syncProfiles, 0); };
const onGuildEvent = () => { setTimeout(syncGuildBoosts, 0); };

export default definePlugin({
    name: "SHIFT",
    description: "Dashboard de personnalisation : badges perso, Nitro Profile et Serveur Boost (Niveau 3, rôles dégradés, tag, 1 serveur par compte), côté client et partagé entre utilisateurs SHIFT.",
    authors: [{ name: "SHIFT", id: 0n }],
    dependencies: ["BadgeAPI"],
    settings,

    // Bannière : on s'accroche à la classe de profil de Discord (getBannerURL).
    patches: [
        {
            find: "get premiumType(){return this._userProfile.premiumType}",
            replacement: {
                match: /getBannerURL\((\i)\)\{/,
                replace: "getBannerURL($1){const __sb=$self.bannerFor(this.userId);if(__sb)return __sb;"
            }
        }
    ],

    bannerFor(userId?: string) {
        bannerCalls++;
        return profileFor(userId)?.bannerImage || undefined;
    },

    toolboxActions: {
        "Ouvrir le Dashboard SHIFT": openDashboard
    },

    start() {
        ensureAccount();
        addProfileBadge(shiftBadge);
        installGuildIconHooks();
        syncProfiles();
        syncGuildBoosts();
        FluxDispatcher.subscribe("USER_UPDATE", onProfileEvent);
        FluxDispatcher.subscribe("CONNECTION_OPEN", onProfileEvent);
        FluxDispatcher.subscribe("USER_PROFILE_FETCH_SUCCESS", onProfileEvent);
        FluxDispatcher.subscribe("CONNECTION_OPEN", onGuildEvent);
        FluxDispatcher.subscribe("GUILD_CREATE", onGuildEvent);
        FluxDispatcher.subscribe("GUILD_UPDATE", onGuildEvent);
        FluxDispatcher.subscribe("GUILD_ROLE_CREATE", onGuildEvent);
        FluxDispatcher.subscribe("GUILD_ROLE_UPDATE", onGuildEvent);
        FluxDispatcher.subscribe("GUILD_ROLE_DELETE", onGuildEvent);
        startSync();
    },

    stop() {
        removeProfileBadge(shiftBadge);
        removeGuildIconHooks();
        FluxDispatcher.unsubscribe("USER_UPDATE", onProfileEvent);
        FluxDispatcher.unsubscribe("CONNECTION_OPEN", onProfileEvent);
        FluxDispatcher.unsubscribe("USER_PROFILE_FETCH_SUCCESS", onProfileEvent);
        FluxDispatcher.unsubscribe("CONNECTION_OPEN", onGuildEvent);
        FluxDispatcher.unsubscribe("GUILD_CREATE", onGuildEvent);
        FluxDispatcher.unsubscribe("GUILD_UPDATE", onGuildEvent);
        FluxDispatcher.unsubscribe("GUILD_ROLE_CREATE", onGuildEvent);
        FluxDispatcher.unsubscribe("GUILD_ROLE_UPDATE", onGuildEvent);
        FluxDispatcher.unsubscribe("GUILD_ROLE_DELETE", onGuildEvent);
        stopSync();
        restoreAllProfiles();
        restoreAllGuilds();
    }
});