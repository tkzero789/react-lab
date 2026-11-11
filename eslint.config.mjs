import nextConfig from "eslint-config-next";
import tsPlugin from "@typescript-eslint/eslint-plugin";

// eslint-disable-next-line import/no-anonymous-default-export
export default [
  ...nextConfig,
  {
    plugins: {
      "@typescript-eslint": tsPlugin,
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          vars: "all",
          args: "after-used",
          ignoreRestSiblings: true,
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],
    },
  },
  {
    /* Every attachment UI goes through AttachmentField, so the apps cannot drift apart */
    files: ["**/*.{ts,tsx}"],
    ignores: ["components/attachments/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            "attachment-grid",
            "attachment-viewer",
            "add-file-popover",
          ].map((name) => ({
            name: `@/components/attachments/${name}`,
            message:
              "Use AttachmentField from @/components/attachments/attachment-field.",
          })),
        },
      ],
    },
  },
];
