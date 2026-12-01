import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithApprovalResponses, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { useQueryClient } from '@tanstack/react-query';
import { useAppState } from '../App.jsx';
import { api } from '../lib/api.js';
import { CLIENT_TOOLS, TOOL_LABELS, runClientTool } from './tools.js';
import { Markdown } from './Markdown.jsx';
import { IconClose, IconNew, IconSend, IconStop } from '../components/icons.jsx';

const MODEL = 'go_everyday';
const MAX_AUTO_SENDS = 6;

const SYSTEM = `You are the enrollment and net tuition revenue forecaster for Elmhurst University (Elmhurst, Illinois, DuPage County), a private nonprofit university. You work for its enrollment management, finance and institutional research staff.

What you can see, through tools:
- Illinois high school graduates by class, actual and projected (WICHE Knocking at the College Door, Dec 2024). Illinois peaked with the class of 2015; WICHE projects the class of 2035 about 18% below 2025.
- Illinois public enrollment by grade statewide and by county (ISBE Report Card, Oct 1 counts).
- Elmhurst's published fall figures (Data Book 2025-26): applicants, admits, new freshmen and transfers, headcount, retention, Pell share, tuition and fees.
- Elmhurst first-year funnel split Pell / non-Pell (admits, deposits, census enrollment), melt timing, new students by county, cohort discount rates. THESE ARE DEMO DATA standing in for Elmhurst's Informer datasets during the pilot. Say so when a conclusion rests on them.
- A cohort-flow forecast model (run_forecast) covering 10 falls past the latest actual.

How the model works: applicants scale with Illinois graduates (90% of first-years are from Illinois) and an optional market-share drift; admits split Pell/non-Pell; deposit rate and melt by Pell status give census enrollment; each entering cohort carries forward on a retention curve and pays each year's sticker price less the discount rate it entered with. Revenue is fall full-time undergraduate headcount times net tuition. It excludes graduate, adult and part-time students, room and board, and spring attrition.

Definitions: deposit rate = deposits / admits. Melt = deposited but not enrolled at census, over deposits. Show rate = 1 - melt. Yield = enrolled / admits.

Useful framing the staff already use: deposits holding while melt rises points to a late-stage affordability problem (cheaper to fix: gap aid, earlier packaging, summer outreach); deposits falling points to a competitive loss earlier in the cycle. FAFSA timing: the delayed 2024-25 FAFSA hit the Fall 2024 entering class; the 2025-26 form launched close to on time (Nov 21, 2024) for Fall 2025; 2026-27 launched Sep 24, 2025. If someone attributes a Fall 2025 decline to the FAFSA rollout, point out the timing and what else could explain it (the SAI formula change widening Pell eligibility, affordability gaps, competitors such as public universities' AIM HIGH grants).

Rules:
- Get numbers from tools; never invent or estimate a figure you could look up. Call several tools at once when a question needs them.
- To answer what-if questions, call run_forecast with only the levers that change, and compare against the baseline (fromBaseline: true) when useful. Rates are decimal fractions.
- Only set apply: true when the user asks to see or set a scenario on screen.
- Answer first, in a sentence or two, then the supporting numbers. Prefer a short table for multi-year comparisons. Money as $55.5M or $412K; rates as 12.3%; changes in percentage points as "pts".
- Be concise. No preamble, no restating the question.`;

function useCopilot() {
    const app = useAppState();
    const queryClient = useQueryClient();
    const live = useRef(null);
    live.current = { ...app, queryClient };
    const autoSends = useRef(0);
    const addToolOutputRef = useRef(null);

    const transport = useMemo(() => new DefaultChatTransport({
        api: `/api/models/${MODEL}/_chat`,
        prepareSendMessagesRequest: async ({ messages, trigger, messageId, id }) => {
            const { section, scenario, defaults } = live.current;
            const scenarioChanges = {};
            if (scenario && defaults) {
                for (const k of Object.keys(scenario)) {
                    if (Math.abs(scenario[k] - defaults[k]) > 1e-9) scenarioChanges[k] = { from: +defaults[k].toFixed(4), to: +scenario[k].toFixed(4) };
                }
            }
            const ctx = await api('copilot/context', { method: 'POST', body: { section, scenarioChanges } }).catch(() => null);
            return {
                body: {
                    id, messages, trigger, messageId,
                    system: SYSTEM,
                    dynamicSystem: ctx?.dynamicSystem || undefined,
                    tools: CLIENT_TOOLS,
                    outputSize: 'medium'
                }
            };
        }
    }), []);

    const chat = useChat({
        transport,
        experimental_throttle: 50,
        sendAutomaticallyWhen: (o) => {
            if (autoSends.current >= MAX_AUTO_SENDS) return false;
            const go = lastAssistantMessageIsCompleteWithToolCalls(o) || lastAssistantMessageIsCompleteWithApprovalResponses(o);
            if (go) autoSends.current += 1;
            return go;
        },
        async onToolCall({ toolCall }) {
            const output = await runClientTool(toolCall, live.current);
            if (output === undefined) return;
            addToolOutputRef.current?.({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output });
        }
    });
    addToolOutputRef.current = chat.addToolOutput;

    const continuing = chat.status === 'ready' && chat.messages.length > 0 &&
        (lastAssistantMessageIsCompleteWithToolCalls({ messages: chat.messages }) ||
            lastAssistantMessageIsCompleteWithApprovalResponses({ messages: chat.messages }));
    const busy = chat.status === 'submitted' || chat.status === 'streaming' || continuing;

    const send = (text) => {
        autoSends.current = 0;
        chat.sendMessage({ parts: [{ type: 'text', text }] });
    };
    return { ...chat, busy, send };
}

const SUGGESTIONS = [
    'How much net tuition do we lose by Fall 2030 if Illinois graduates fall as WICHE projects and nothing else changes?',
    'Is the Fall 2025 yield trough concentrated in Pell students, and does the FAFSA timing explain it?',
    'Are deposits falling or is melt rising? What does that say about affordability vs. competition?',
    'If we cut Pell melt back to its Fall 2023 level, what is that worth over the next five years?',
    'Which feeder counties are shrinking fastest, and how much of our class comes from them?'
];

function statusOf(err) {
    if (err?.status) return err.status;
    try { return JSON.parse(err?.message)?.statusCode; } catch { return undefined; }
}
function describe(err) {
    const status = statusOf(err);
    const m = String(err?.message || err);
    if (status === 402 || /budget|credit/i.test(m)) return 'The forecaster is out of AI budget for now. An admin can raise it under AI settings.';
    if (status === 401) return "You're signed out. Sign in to Informer again to keep going.";
    if (status === 403) return "AI isn't enabled for your account. Ask an Informer admin to turn it on.";
    if (status === 400 && /AI is not enabled/i.test(m)) return 'AI is turned off on this Informer.';
    if (/Failed to fetch|network/i.test(m)) return 'Lost the connection while answering.';
    return 'Something went wrong answering that.';
}

export default function Copilot({ onClose }) {
    const chat = useCopilot();
    const [input, setInput] = useState('');
    const logRef = useRef(null);
    const pinned = useRef(true);
    const taRef = useRef(null);

    const submit = (text) => {
        const t = (text ?? input).trim();
        if (!t || chat.busy) return;
        setInput('');
        pinned.current = true;
        chat.send(t);
    };

    // Follow the bottom only while busy and pinned there.
    useEffect(() => {
        const el = logRef.current;
        if (el && pinned.current) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }, [chat.messages, chat.busy]);

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape' && chat.busy) chat.stop(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [chat.busy, chat]);

    useEffect(() => () => chat.stop(), []);   // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const ta = taRef.current;
        if (!ta) return;
        ta.style.height = 'auto';
        ta.style.height = `${Math.min(160, ta.scrollHeight)}px`;
    }, [input]);

    const last = chat.messages[chat.messages.length - 1];
    const waiting = chat.busy && (!last || last.role === 'user' || !hasVisible(last));

    return (
        <aside className="copilot" aria-label="Ask the forecaster">
            <div className="copilot-head">
                <h2>Ask the forecaster</h2>
                <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" className="icon-btn" title="New conversation" aria-label="New conversation"
                        onClick={() => { chat.stop(); chat.setMessages([]); chat.clearError(); }} disabled={!chat.messages.length}>
                        <IconNew />
                    </button>
                    <button type="button" className="icon-btn" title="Close" aria-label="Close" onClick={onClose}><IconClose /></button>
                </div>
            </div>

            <div className="copilot-log" ref={logRef}
                onScroll={(e) => { const el = e.currentTarget; pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}>
                {chat.messages.length === 0 ? (
                    <div className="copilot-empty">
                        <p>Ask about the forecast, the Illinois market, Pell yield, or deposits and melt. Answers use the same data and model as the pages, and can set the scenario for you.</p>
                        {SUGGESTIONS.map(s => <button key={s} type="button" className="suggestion" onClick={() => submit(s)}>{s}</button>)}
                    </div>
                ) : chat.messages.map((m, i) => (
                    <Message key={m.id} message={m} live={chat.busy && i === chat.messages.length - 1} />
                ))}
                {waiting && <div className="thinking" aria-live="polite">Thinking…</div>}
                {chat.error && (
                    <div className="copilot-error" role="alert">
                        <span>{describe(chat.error)}</span>
                        <button type="button" className="btn" onClick={() => { chat.clearError(); chat.regenerate(); }}>Try again</button>
                    </div>
                )}
            </div>

            <form className="composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
                <textarea ref={taRef} rows={1} value={input} placeholder="Ask about enrollment or revenue"
                    aria-label="Message" onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} />
                {chat.busy ? (
                    <button type="button" className="send-btn stop" onClick={() => chat.stop()} aria-label="Stop"><IconStop /></button>
                ) : (
                    <button type="submit" className="send-btn" aria-label="Send" disabled={!input.trim()}><IconSend /></button>
                )}
            </form>
        </aside>
    );
}

function hasVisible(m) {
    return m.parts.some(p => (p.type === 'text' && p.text.trim()) || p.type.startsWith('tool-'));
}

// Merge consecutive text parts: the stream splits text around tool calls, which aren't paragraph breaks.
function groupParts(parts) {
    const out = [];
    for (const p of parts) {
        if (p.type === 'text') {
            const prev = out[out.length - 1];
            if (prev?.type === 'text') prev.text += p.text;
            else out.push({ type: 'text', text: p.text });
        } else if (p.type.startsWith('tool-')) out.push(p);
    }
    return out;
}

const Message = memo(function Message({ message, live }) {
    if (message.role === 'user') {
        return <div className="msg-user">{message.parts.filter(p => p.type === 'text').map(p => p.text).join('')}</div>;
    }
    const groups = groupParts(message.parts);
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {groups.map((p, i) => p.type === 'text'
                ? (p.text.trim() ? <Markdown key={i} text={p.text} live={live && i === groups.length - 1} /> : null)
                : <ToolCard key={p.toolCallId || i} part={p} />)}
        </div>
    );
});

function ToolCard({ part }) {
    const name = part.type.slice(5);
    const failed = part.state === 'output-error' || (part.state === 'output-available' && part.output?.error);
    const done = part.state === 'output-available' && !failed;
    const label = part.input?.aiProgressMessage || TOOL_LABELS[name] || 'Working';
    const scen = name === 'run_forecast' && part.input?.scenario ? Object.keys(part.input.scenario).length : 0;
    return (
        <div className={`tool-card ${failed ? 'failed' : done ? 'done' : 'running'}`} title={failed ? String(part.output?.error || part.errorText) : undefined}>
            <i className="dot" />
            <span>{label}{scen ? ` (${scen} lever${scen > 1 ? 's' : ''} changed)` : ''}{failed ? ': failed' : ''}</span>
        </div>
    );
}
