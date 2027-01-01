export interface PublicDomainAuthor {
  name: string;
  deathYear: number;
  country: string;
  aliases?: string[];
  notableWorks?: string;
}

export interface ProtectedAuthor {
  name: string;
  deathYear: number;
  publicDomainYearBR: number;
  aliases?: string[];
}

// Regra no Brasil (Lei 9.610/98): domínio público em 1º de janeiro do ano seguinte a (morte + 70 anos)
export const PUBLIC_DOMAIN_AUTHORS: PublicDomainAuthor[] = [
  { name: "Machado de Assis", deathYear: 1908, country: "Brasil", notableWorks: "Dom Casmurro, Memórias Póstumas de Brás Cubas" },
  { name: "José de Alencar", deathYear: 1877, country: "Brasil", notableWorks: "Iracema, O Guarani, Senhora" },
  { name: "Aluísio Azevedo", deathYear: 1913, country: "Brasil", notableWorks: "O Cortiço, Casa de Pensão" },
  { name: "Lima Barreto", deathYear: 1922, country: "Brasil", notableWorks: "Triste Fim de Policarpo Quaresma" },
  { name: "Euclides da Cunha", deathYear: 1909, country: "Brasil", notableWorks: "Os Sertões" },
  { name: "Raul Pompeia", deathYear: 1895, country: "Brasil", notableWorks: "O Ateneu" },
  { name: "Álvares de Azevedo", deathYear: 1852, country: "Brasil", notableWorks: "Noite na Taverna, Lira dos Vinte Anos" },
  { name: "Castro Alves", deathYear: 1871, country: "Brasil", notableWorks: "Espumas Flutuantes, O Navio Negreiro" },
  { name: "Gonçalves Dias", deathYear: 1864, country: "Brasil", notableWorks: "Canção do Exílio, Primeiros Cantos" },
  { name: "Olavo Bilac", deathYear: 1918, country: "Brasil", notableWorks: "Via Láctea, Poesias" },
  { name: "Cruz e Sousa", deathYear: 1898, country: "Brasil", notableWorks: "Broquéis, Faróis" },
  { name: "Graça Aranha", deathYear: 1931, country: "Brasil", notableWorks: "Canaã" },
  { name: "Monteiro Lobato", deathYear: 1948, country: "Brasil", notableWorks: "Reinações de Narizinho, Sítio do Picapau Amarelo" },
  { name: "Mário de Andrade", deathYear: 1945, country: "Brasil", notableWorks: "Macunaíma, Pauliceia Desvairada" },
  { name: "Oswald de Andrade", deathYear: 1954, country: "Brasil", notableWorks: "Memórias Sentimentais de João Miramar" },
  { name: "Graciliano Ramos", deathYear: 1953, country: "Brasil", notableWorks: "Vidas Secas, São Bernardo" },
  { name: "Júlia Lopes de Almeida", deathYear: 1934, country: "Brasil", notableWorks: "A Falência, A Intrusa" },
  { name: "Maria Firmina dos Reis", deathYear: 1917, country: "Brasil", notableWorks: "Úrsula" },
  { name: "Eça de Queirós", deathYear: 1900, country: "Portugal", aliases: ["eca de queiroz"], notableWorks: "O Primo Basílio, Os Maias" },
  { name: "Fernando Pessoa", deathYear: 1935, country: "Portugal", notableWorks: "Livro do Desassossego, Mensagem" },
  { name: "Florbela Espanca", deathYear: 1930, country: "Portugal", notableWorks: "Charneca em Flor" },
  { name: "Camilo Castelo Branco", deathYear: 1890, country: "Portugal", notableWorks: "Amor de Perdição" },
  { name: "Luís de Camões", deathYear: 1580, country: "Portugal", aliases: ["camoes"], notableWorks: "Os Lusíadas" },
  { name: "Jane Austen", deathYear: 1817, country: "Reino Unido", notableWorks: "Orgulho e Preconceito, Razão e Sensibilidade" },
  { name: "Mary Shelley", deathYear: 1851, country: "Reino Unido", notableWorks: "Frankenstein" },
  { name: "Charlotte Brontë", deathYear: 1855, country: "Reino Unido", aliases: ["bronte", "charlotte bronte"], notableWorks: "Jane Eyre" },
  { name: "Emily Brontë", deathYear: 1848, country: "Reino Unido", aliases: ["emily bronte"], notableWorks: "O Morro dos Ventos Uivantes" },
  { name: "Charles Dickens", deathYear: 1870, country: "Reino Unido", notableWorks: "Oliver Twist, Grandes Esperanças" },
  { name: "William Shakespeare", deathYear: 1616, country: "Reino Unido", notableWorks: "Hamlet, Romeu e Julieta, Macbeth" },
  { name: "Oscar Wilde", deathYear: 1900, country: "Irlanda", notableWorks: "O Retrato de Dorian Gray" },
  { name: "Bram Stoker", deathYear: 1912, country: "Irlanda", notableWorks: "Drácula" },
  { name: "Arthur Conan Doyle", deathYear: 1930, country: "Reino Unido", notableWorks: "Sherlock Holmes" },
  { name: "H. G. Wells", deathYear: 1946, country: "Reino Unido", aliases: ["hg wells", "herbert george wells"], notableWorks: "A Máquina do Tempo, A Guerra dos Mundos" },
  { name: "Virginia Woolf", deathYear: 1941, country: "Reino Unido", notableWorks: "Mrs. Dalloway, Ao Farol" },
  { name: "George Orwell", deathYear: 1950, country: "Reino Unido", notableWorks: "1984, A Revolução dos Bichos" },
  { name: "Edgar Allan Poe", deathYear: 1849, country: "EUA", notableWorks: "O Corvo, Contos de Mistério" },
  { name: "H. P. Lovecraft", deathYear: 1937, country: "EUA", aliases: ["hp lovecraft", "lovecraft"], notableWorks: "O Chamado de Cthulhu" },
  { name: "Mark Twain", deathYear: 1910, country: "EUA", notableWorks: "As Aventuras de Tom Sawyer" },
  { name: "Louisa May Alcott", deathYear: 1888, country: "EUA", notableWorks: "Mulherzinhas" },
  { name: "F. Scott Fitzgerald", deathYear: 1940, country: "EUA", aliases: ["scott fitzgerald"], notableWorks: "O Grande Gatsby" },
  { name: "Fiódor Dostoiévski", deathYear: 1881, country: "Rússia", aliases: ["dostoievski", "dostoevsky"], notableWorks: "Crime e Castigo, Os Irmãos Karamázov" },
  { name: "Liev Tolstói", deathYear: 1910, country: "Rússia", aliases: ["tolstoi", "leo tolstoy"], notableWorks: "Guerra e Paz, Anna Kariênina" },
  { name: "Anton Tchekhov", deathYear: 1904, country: "Rússia", aliases: ["tchekhov", "chekhov"], notableWorks: "Contos, A Gaivota" },
  { name: "Franz Kafka", deathYear: 1924, country: "Tchéquia", notableWorks: "A Metamorfose, O Processo" },
  { name: "Victor Hugo", deathYear: 1885, country: "França", notableWorks: "Os Miseráveis, O Corcunda de Notre-Dame" },
  { name: "Alexandre Dumas", deathYear: 1870, country: "França", notableWorks: "O Conde de Monte Cristo, Os Três Mosqueteiros" },
  { name: "Júlio Verne", deathYear: 1905, country: "França", aliases: ["jules verne"], notableWorks: "Vinte Mil Léguas Submarinas, A Volta ao Mundo em 80 Dias" },
  { name: "Gustave Flaubert", deathYear: 1880, country: "França", notableWorks: "Madame Bovary" },
  { name: "Antoine de Saint-Exupéry", deathYear: 1944, country: "França", aliases: ["saint exupery", "pequeno principe"], notableWorks: "O Pequeno Príncipe" },
  { name: "Miguel de Cervantes", deathYear: 1616, country: "Espanha", notableWorks: "Dom Quixote" },
  { name: "Dante Alighieri", deathYear: 1321, country: "Itália", notableWorks: "A Divina Comédia" },
  { name: "Homero", deathYear: -800, country: "Grécia Antiga", notableWorks: "Ilíada, Odisseia" },
];

// Autores muito buscados que AINDA NÃO estão em domínio público no Brasil
export const PROTECTED_AUTHORS: ProtectedAuthor[] = [
  { name: "Agatha Christie", deathYear: 1976, publicDomainYearBR: 2047, aliases: ["agata criste", "agata christie", "agatha criste", "agatha cristie", "christie"] },
  { name: "Clarice Lispector", deathYear: 1977, publicDomainYearBR: 2048, aliases: ["clarice"] },
  { name: "J. R. R. Tolkien", deathYear: 1973, publicDomainYearBR: 2044, aliases: ["tolkien", "jrr tolkien"] },
  { name: "C. S. Lewis", deathYear: 1963, publicDomainYearBR: 2034, aliases: ["cs lewis"] },
  { name: "Cecília Meireles", deathYear: 1964, publicDomainYearBR: 2035, aliases: ["cecilia meireles"] },
  { name: "Guimarães Rosa", deathYear: 1967, publicDomainYearBR: 2038, aliases: ["guimaraes rosa"] },
  { name: "Carlos Drummond de Andrade", deathYear: 1987, publicDomainYearBR: 2058, aliases: ["drummond"] },
  { name: "Jorge Amado", deathYear: 2001, publicDomainYearBR: 2072 },
  { name: "Gabriel García Márquez", deathYear: 2014, publicDomainYearBR: 2085, aliases: ["garcia marquez"] },
  { name: "Colleen Hoover", deathYear: 0, publicDomainYearBR: 2100 },
  { name: "Stephen King", deathYear: 0, publicDomainYearBR: 2100 },
  { name: "J. K. Rowling", deathYear: 0, publicDomainYearBR: 2100, aliases: ["jk rowling", "harry potter"] },
];

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchKnownAuthor(input: string):
  | { type: "public_domain"; author: PublicDomainAuthor }
  | { type: "protected"; author: ProtectedAuthor }
  | null {
  const norm = normalizeForMatch(input);
  if (!norm) return null;

  for (const author of PROTECTED_AUTHORS) {
    const candidates = [author.name, ...(author.aliases || [])].map(normalizeForMatch);
    if (candidates.some((c) => c.length >= 4 && (norm.includes(c) || c.includes(norm)))) {
      return { type: "protected", author };
    }
  }

  for (const author of PUBLIC_DOMAIN_AUTHORS) {
    const candidates = [author.name, ...(author.aliases || [])].map(normalizeForMatch);
    if (candidates.some((c) => c.length >= 4 && norm.includes(c))) {
      return { type: "public_domain", author };
    }
  }

  return null;
}
