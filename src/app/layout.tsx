import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VetPesquisa — Assistente acadêmico veterinário',
  description:
    'Uma ferramenta acadêmica para pesquisar literatura científica em Medicina Veterinária, com referências rastreáveis e links autorizados.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
