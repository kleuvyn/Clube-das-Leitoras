# SEO

Configure `NEXT_PUBLIC_SITE_URL` com a URL pública canônica, incluindo `https://`.
O sitemap em `/sitemap.xml` inclui páginas públicas e publicações do blog;
páginas privadas e o ranking não são incluídos. Publicações novas aparecem após
a atualização do cache do sitemap, que pode levar até uma hora.

Durante a manutenção, as páginas exibem `noindex`; a indexação pública depende
da abertura do site. Deploys de preview da Vercel também usam `noindex`.

Após publicar e abrir o site:

1. Verifique a propriedade do domínio no Google Search Console.
2. Envie `https://clubedasleitoras.com.br/sitemap.xml`, ajustando o domínio se necessário.
3. Use a inspeção de URL para conferir a página inicial e uma publicação do blog.
4. Acompanhe a indexação e os relatórios no Search Console. O envio do sitemap
   não garante indexação nem posição nos resultados.
