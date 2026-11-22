/* Markdown text styled with the design tokens */

import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { cn } from "@/lib/utils"

/* Own styles instead of the typography plugin, so the text uses the theme colors in light and dark mode */
const components: Components = {
  h1: ({ node: _, ...props }) => (
    <h2
      className="mt-8 text-2xl font-semibold tracking-tight text-balance first:mt-0"
      {...props}
    />
  ),
  h2: ({ node: _, ...props }) => (
    <h3
      className="mt-8 text-xl font-semibold tracking-tight text-balance first:mt-0"
      {...props}
    />
  ),
  h3: ({ node: _, ...props }) => (
    <h4 className="mt-6 font-semibold first:mt-0" {...props} />
  ),
  h4: ({ node: _, ...props }) => (
    <h5 className="mt-6 font-medium first:mt-0" {...props} />
  ),
  p: ({ node: _, ...props }) => <p className="mt-3 first:mt-0" {...props} />,
  ul: ({ node: _, ...props }) => (
    <ul
      className="mt-3 list-disc pl-6 marker:text-muted-foreground first:mt-0 [&_ol]:mt-1 [&_ul]:mt-1"
      {...props}
    />
  ),
  ol: ({ node: _, ...props }) => (
    <ol
      className="mt-3 list-decimal pl-6 marker:text-muted-foreground first:mt-0 [&_ol]:mt-1 [&_ul]:mt-1"
      {...props}
    />
  ),
  li: ({ node: _, ...props }) => <li className="mt-1 pl-1" {...props} />,
  a: ({ node: _, ...props }) => (
    <a
      target="_blank"
      rel="noreferrer"
      className="font-medium underline underline-offset-4 hover:text-muted-foreground"
      {...props}
    />
  ),
  strong: ({ node: _, ...props }) => (
    <strong className="font-semibold" {...props} />
  ),
  blockquote: ({ node: _, ...props }) => (
    <blockquote
      className="mt-3 border-l-2 pl-4 text-muted-foreground first:mt-0"
      {...props}
    />
  ),
  hr: ({ node: _, ...props }) => <hr className="my-6" {...props} />,
  code: ({ node: _, ...props }) => (
    <code
      className="rounded-xs bg-muted px-1 py-0.5 font-mono text-[0.875em]"
      {...props}
    />
  ),
  pre: ({ node: _, ...props }) => (
    <pre
      className="mt-3 overflow-x-auto rounded-md bg-muted p-3 first:mt-0 [&_code]:bg-transparent [&_code]:p-0"
      {...props}
    />
  ),
  /* A wide table scrolls in its own box, so the page does not scroll sideways */
  table: ({ node: _, ...props }) => (
    <div className="mt-3 overflow-x-auto first:mt-0">
      <table className="w-full border-collapse text-[0.9em]" {...props} />
    </div>
  ),
  th: ({ node: _, ...props }) => (
    <th
      className="border-b px-2 py-1.5 text-left font-medium text-muted-foreground"
      {...props}
    />
  ),
  td: ({ node: _, ...props }) => (
    <td className="border-b px-2 py-1.5 align-top" {...props} />
  ),
}

type Props = {
  children: string
  className?: string
}

/* react-markdown does not render raw HTML, so LLM text cannot inject markup. Do not add rehype-raw. */
export function Markdown({ children, className }: Props) {
  return (
    <div className={cn("leading-relaxed", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
