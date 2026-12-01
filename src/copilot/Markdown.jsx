import { memo, useEffect, useRef, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: false });

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
        const href = node.getAttribute('href') || '';
        if (!/^(https?:|mailto:)/i.test(href)) node.removeAttribute('href');
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
    }
});

// Close unbalanced emphasis/code in the trailing paragraph so half-streamed text renders cleanly.
function closeOpenMarks(text) {
    const tail = text.slice(text.lastIndexOf('\n\n') + 1);
    let out = text;
    if ((tail.match(/`/g) || []).length % 2) out += '`';
    if ((tail.match(/\*\*/g) || []).length % 2) out += '**';
    return out;
}

const Block = memo(function Block({ raw }) {
    const html = DOMPurify.sanitize(marked.parse(raw));
    return <div dangerouslySetInnerHTML={{ __html: html }} />;
});

/**
 * Paced reveal: replies can arrive whole through the App proxy, so text is
 * released on its own clock, a few words per frame, snapping to word ends.
 */
function useReveal(text, live) {
    const [shown, setShown] = useState(live ? 0 : text.length);
    const shownRef = useRef(shown);
    useEffect(() => {
        if (shownRef.current >= text.length) return;
        if (document.hidden) { shownRef.current = text.length; setShown(text.length); return; }
        let raf;
        const step = () => {
            const n = shownRef.current;
            let next = n + Math.max(3, Math.ceil((text.length - n) / 40));
            const space = text.indexOf(' ', next);
            if (space !== -1 && space - next < 12) next = space;
            next = Math.min(text.length, next);
            shownRef.current = next;
            setShown(next);
            if (next < text.length) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [text]);
    return text.slice(0, shown);
}

export function Markdown({ text, live }) {
    const visible = useReveal(text, live);
    const src = closeOpenMarks(visible);
    const blocks = marked.lexer(src).filter(t => t.type !== 'space').map(t => t.raw);
    return (
        <div className="msg-ai">
            {blocks.map((raw, i) => <Block key={i} raw={raw} />)}
        </div>
    );
}
