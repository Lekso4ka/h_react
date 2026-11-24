import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { App } from "./App";
import { ContextProvider, useCtx } from "./Ctx";
import { isDataReady, loadSiteData } from "./data/store";
import { loadStaticContent } from "./data/staticContent";
import { readStoredLang, t } from "./i18n/strings";
import { lines } from "./utils/lines";
import { GlobalStyles } from "./styles/GlobalSt";

const consentKey = "hotel.analyticsConsent.v1";
const counterId = 102464375;
let lastTrackedUrl = "";

function trackPage(url) {
    if (url === lastTrackedUrl) return;
    if (!lastTrackedUrl) {
        window.ym = window.ym || function () {
            (window.ym.a = window.ym.a || []).push(arguments);
        };
        window.ym.l = window.ym.l || Date.now();
        const src = "https://mc.yandex.ru/metrika/tag.js";
        if (!Array.from(document.scripts).some(script => script.src === src)) {
            const script = document.createElement("script");
            script.async = true;
            script.src = src;
            document.head.appendChild(script);
        }
        window.ym(counterId, "init", {
            webvisor: true, clickmap: true, ecommerce: "dataLayer",
            referrer: document.referrer, url, accurateTrackBounce: true, trackLinks: true,
        });
    } else {
        window.ym(counterId, "hit", url, { referer: lastTrackedUrl });
    }
    lastTrackedUrl = url;
}

function AnalyticsConsent() {
    const { lang } = useCtx();
    const location = useLocation();
    const [choice, setChoice] = useState("loading");

    useEffect(() => {
        let stored;
        try { stored = window.localStorage.getItem(consentKey); } catch {}
        setChoice(["accepted", "declined"].includes(stored) ? stored : "pending");
    }, []);

    useEffect(() => {
        if (choice === "accepted") trackPage(window.location.href);
    }, [choice, location.pathname, location.search, location.hash]);

    function choose(value) {
        try { window.localStorage.setItem(consentKey, value); } catch {}
        setChoice(value);
    }

    if (choice !== "pending") return null;
    const english = lang === "en";
    return (
        <section className="hotel-cookie-banner" role="dialog" aria-labelledby="hotel-cookie-message" style={{
            position: "fixed", left: "2.4rem", bottom: "2.4rem", zIndex: 2147483647,
            boxSizing: "border-box", width: "min(60.9rem, calc(100% - 4.8rem))", minHeight: "12rem", containerType: "inline-size",
            background: "#FFF6F0", color: "#2F3034", border: "1px solid #96281F", padding: "1rem clamp(0.8rem, 3vw, 2.4rem)",
            display: "flex", flexDirection: "column", justifyContent: "center", gap: "1.2rem",
        }}>
            <style>{`
                .hotel-cookie-banner button { background-color: #96281F; transition: background-color .2s; }
                @media (hover: hover) {
                    .hotel-cookie-banner button:hover { background-color: #A03229; }
                }
            `}</style>
            <p id="hotel-cookie-message" style={{ margin: 0, whiteSpace: "nowrap", font: '500 1.4rem/1.43 Manrope, sans-serif', fontSize: "min(1.4rem, 3.6cqw)" }}>
                {english ? <>With your consent, we use Yandex Metrica cookies<br />to analyse website traffic.</>
                    : <>С вашего согласия мы используем файлы cookie<br />Яндекс Метрики для анализа посещаемости сайта.</>}
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "clamp(0.4rem, 2vw, 1.2rem)" }}>
                {[
                    ["accepted", english ? "Accept" : "Принять"],
                    ["declined", english ? "Decline" : "Отклонить"],
                ].map(([value, label]) => (
                    <button key={value} type="button" onClick={() => choose(value)} style={{
                        width: "auto", minWidth: 0, height: "auto", boxSizing: "border-box",
                        border: 0, borderRadius: 0, whiteSpace: "nowrap", padding: "1.2rem clamp(0.4rem, 2vw, 1.2rem)",
                        color: "#FFF6F0", cursor: "pointer", textTransform: "uppercase", font: '500 1.4rem/2rem "Playfair Display", serif',
                    }}>{label}</button>
                ))}
            </div>
        </section>
    );
}

const ScrollToTop = () => {
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return null;
};

const PublicApp = () => {
    const { lang } = useCtx();
    return <App key={lang} />;
};

export function bootLang() {
    if (typeof window !== "undefined" && (window.__SITE__?.lang === "en" || window.__SITE__?.lang === "ru")) {
        return window.__SITE__.lang;
    }
    return readStoredLang();
}

export const PublicRoot = ({ initialLang }) => {
    const lang = initialLang === "en" || initialLang === "ru" ? initialLang : bootLang();
    const [ready, setReady] = useState(() => isDataReady());
    const [error, setError] = useState("");

    useEffect(() => {
        if (isDataReady()) return undefined;
        let cancelled = false;
        Promise.all([
            loadSiteData({ force: true, lang: readStoredLang() }),
            loadStaticContent(),
        ])
            .then(() => {
                if (!cancelled) setReady(true);
            })
            .catch((err) => {
                if (!cancelled) setError(err.message || t(readStoredLang(), "loadError"));
            });

        return () => {
            cancelled = true;
        };
    }, []);

    if (error) {
        return (
            <div style={{ padding: 40, fontFamily: "Manrope, sans-serif" }}>
                {lines(error)}
            </div>
        );
    }

    if (!ready) return null;

    return (
        <ContextProvider initialLang={lang}>
            <ScrollToTop />
            <GlobalStyles />
            <PublicApp />
            <AnalyticsConsent />
        </ContextProvider>
    );
};
