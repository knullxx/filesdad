export function JsonLd({ data }: { readonly data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // Safe static serialization of trusted schema objects
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
