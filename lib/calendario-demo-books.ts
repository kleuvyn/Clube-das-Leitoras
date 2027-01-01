function makeCover(title: string, author: string, bg: string, accent: string): string {
  const safeTitle = title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const safeAuthor = author
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const words = safeTitle.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > 14 && line) {
      lines.push(line);
      line = w;
    } else {
      line = (line + " " + w).trim();
    }
  }
  if (line) lines.push(line);

  const titleSvg = lines
    .slice(0, 4)
    .map(
      (l, i) =>
        `<text x="120" y="${120 + i * 32}" font-family="Georgia, serif" font-size="24" font-weight="bold" fill="#FFFDF8" text-anchor="middle">${l}</text>`
    )
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="360" viewBox="0 0 240 360">
    <rect width="240" height="360" fill="${bg}"/>
    <rect x="14" y="14" width="212" height="332" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="6 4" opacity="0.75"/>
    <circle cx="120" cy="64" r="14" fill="${accent}" opacity="0.35"/>
    ${titleSvg}
    <line x1="65" y1="270" x2="175" y2="270" stroke="${accent}" stroke-width="1.5" opacity="0.8"/>
    <text x="120" y="302" font-family="Georgia, serif" font-size="13" font-style="italic" fill="${accent}" text-anchor="middle">${safeAuthor}</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function getDemoBooks(year: number) {
  return [
    {
      id: 9001,
      book_name: "Dom Casmurro",
      author: "Machado de Assis",
      author_name: "Machado de Assis",
      genre: "Clássico",
      format: "Físico",
      owned: true,
      rating: 5,
      total_pages: 256,
      status: "lido",
      start_date: `${year}-01-05`,
      end_date: `${year}-01-18`,
      month: 1,
      finish_month: 1,
      year,
      cover_url: makeCover("Dom Casmurro", "Machado de Assis", "#2E6F73", "#D5EFED"),
      review: "Uma narrativa brilhante sobre memória, dúvida e ciúmes.",
    },
    {
      id: 9002,
      book_name: "Vidas Secas",
      author: "Graciliano Ramos",
      author_name: "Graciliano Ramos",
      genre: "Romance",
      format: "Físico",
      owned: true,
      rating: 4.5,
      total_pages: 176,
      status: "lido",
      start_date: `${year}-02-02`,
      end_date: `${year}-02-14`,
      month: 2,
      finish_month: 2,
      year,
      cover_url: makeCover("Vidas Secas", "Graciliano Ramos", "#B05D3B", "#FDE8D7"),
      review: "Seco, direto e profundamente emocionante.",
    },
    {
      id: 9003,
      book_name: "Orgulho e Preconceito",
      author: "Jane Austen",
      author_name: "Jane Austen",
      genre: "Romance",
      format: "E-book",
      owned: true,
      rating: 5,
      total_pages: 424,
      status: "lido",
      start_date: `${year}-03-01`,
      end_date: `${year}-03-22`,
      month: 3,
      finish_month: 3,
      year,
      cover_url: makeCover("Orgulho e Preconceito", "Jane Austen", "#8E4A65", "#F8DCE6"),
      review: "Ironia impecável e personagens inesquecíveis.",
    },
    {
      id: 9004,
      book_name: "O Cortiço",
      author: "Aluísio Azevedo",
      author_name: "Aluísio Azevedo",
      genre: "Clássico",
      format: "E-book",
      owned: true,
      rating: 4,
      total_pages: 312,
      status: "lido",
      start_date: `${year}-04-10`,
      end_date: `${year}-04-27`,
      month: 4,
      finish_month: 4,
      year,
      cover_url: makeCover("O Cortiço", "Aluísio Azevedo", "#4A607A", "#DCE7F5"),
      review: "Um retrato vibrante e intenso da sociedade carioca.",
    },
    {
      id: 9005,
      book_name: "A Metamorfose",
      author: "Franz Kafka",
      author_name: "Franz Kafka",
      genre: "Ficção",
      format: "E-book",
      owned: true,
      rating: 4.5,
      total_pages: 128,
      status: "lido",
      start_date: `${year}-05-03`,
      end_date: `${year}-05-08`,
      month: 5,
      finish_month: 5,
      year,
      cover_url: makeCover("A Metamorfose", "Franz Kafka", "#3D5B47", "#DCEEE2"),
      review: "Curto, inquietante e impossível de esquecer.",
    },
    {
      id: 9006,
      book_name: "1984",
      author: "George Orwell",
      author_name: "George Orwell",
      genre: "Distopia",
      format: "Físico",
      owned: true,
      rating: 5,
      total_pages: 416,
      status: "lido",
      start_date: `${year}-06-04`,
      end_date: `${year}-06-21`,
      month: 6,
      finish_month: 6,
      year,
      cover_url: makeCover("1984", "George Orwell", "#4F3F6B", "#E6DDF5"),
      review: "Assustadoramente atual.",
    },
    {
      id: 9007,
      book_name: "Mrs. Dalloway",
      author: "Virginia Woolf",
      author_name: "Virginia Woolf",
      genre: "Literatura",
      format: "E-book",
      owned: true,
      rating: 0,
      total_pages: 216,
      status: "lendo",
      start_date: `${year}-07-02`,
      end_date: null,
      month: 7,
      year,
      cover_url: makeCover("Mrs. Dalloway", "Virginia Woolf", "#6E5A4F", "#F2E6DF"),
      review: "",
    },
    {
      id: 9008,
      book_name: "Memórias Póstumas de Brás Cubas",
      author: "Machado de Assis",
      author_name: "Machado de Assis",
      genre: "Clássico",
      format: "Físico",
      owned: false,
      rating: 0,
      total_pages: 288,
      status: "planejado",
      start_date: null,
      end_date: null,
      month: 8,
      year,
      cover_url: makeCover("Brás Cubas", "Machado de Assis", "#735F2E", "#F5ECD5"),
      review: "",
    },
  ];
}

export function getDemoShelfData() {
  return {
    lists: [
      { id: 1, name: "Kindle", bookIds: [9003, 9004, 9005, 9007] },
      { id: 2, name: "Favoritos do Clube", bookIds: [9001, 9003, 9006] },
    ],
    favoriteBookIds: [9001, 9003, 9006],
  };
}
