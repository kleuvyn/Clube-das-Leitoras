import { relations, sql } from 'drizzle-orm';
import {
  sqliteTable,
  text,
  integer,
  real,
  blob,
  primaryKey,
} from 'drizzle-orm/sqlite-core';


export const livros = sqliteTable('livros', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  titulo: text('titulo').notNull(),
  isbn: text('isbn'),
  autor: text('autor').notNull(),
  sinopse: text('sinopse'),
  capaUrl: text('capa_url'),
  indicadoPor: text('indicado_por'),
  mes: text('mes').notNull(),
  ano: integer('ano').notNull(),
  tipo: text('tipo').default('candidato'),
  votos: integer('votos').default(0),
  slug: text('slug').unique().notNull(),
  linkCompra: text('link_compra'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const encontros = sqliteTable('encontros', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  titulo: text('titulo').notNull(),
  descricao: text('descricao'),
  local: text('local'),
  data: integer('data', { mode: 'timestamp' }).notNull(),
  horaInicio: text('hora_inicio'),
  horaFim: text('hora_fim'),
  livroDoMes_id: text('livro_do_mes_id').references(() => livros.id, { onDelete: 'set null' }),
  imagemUrl: text('imagem_url'),
  slug: text('slug').unique(),
  valor: text('valor'),
  telefone: text('telefone'),
  linkInscricao: text('link_inscricao'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const eventoConfirmacoes = sqliteTable('evento_confirmacoes', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  eventoId: text('evento_id').notNull().references(() => encontros.id, { onDelete: 'cascade' }),
  usuarioEmail: text('usuario_email').notNull(),
  status: text('status').notNull().default('vou'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const votacoes = sqliteTable('votacoes', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  livro_id: text('livro_id').notNull().references(() => livros.id, { onDelete: 'cascade' }),
  usuario_email: text('usuario_email').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const colaboradoras = sqliteTable('colaboradoras', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text('email').unique().notNull(),
  password: text('password').notNull(),
  name: text('name'),
  avatarUrl: text('avatar_url'),
  carteirinhaUrl: text('carteirinha_url'),
  conchinhas: integer('conchinhas').default(0).notNull(),
  role: text('role').default('colaboradora'),
  mustChangePassword: integer('must_change_password', { mode: 'boolean' }).default(true),
  active: integer('active', { mode: 'boolean' }).default(true),
  status: text('status').default('ativa'),
  phone: text('phone'),
  birthdate: integer('birthdate', { mode: 'timestamp' }),
  tempoClube: text('tempo_clube'),
  enderecoCompleto: text('endereco_completo'),
  cartaMimo: integer('carta_mimo', { mode: 'boolean' }).default(false),
  enviosRealizados: integer('envios_realizados').default(0),
  ultimaInteracao: integer('ultima_interacao', { mode: 'timestamp' }),

  // LGPD: consentimento de tratamento de dados
  gdprConsentido: integer('gdpr_consentido', { mode: 'boolean' }).default(false),
  gdprConsentidoEm: integer('gdpr_consentido_em', { mode: 'timestamp' }),
  gdprConsentimentoVersao: text('gdpr_consentimento_versao'),
  gdprConsentimentoFinalidade: text('gdpr_consentimento_finalidade'),
  tempPasswordExpiresAt: integer('temp_password_expires_at', { mode: 'timestamp' }),

  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
  lastLogin: integer('last_login', { mode: 'timestamp' }),
});

export const whatsappGrupoLista = sqliteTable('whatsapp_grupo_lista', {
  id: integer('id').primaryKey(),
  telefones: text('telefones').notNull(),
});

export const colaboradorasPasswordHistory = sqliteTable('colaboradoras_password_history', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  colaboradoraId: text('colaboradora_id').notNull().references(() => colaboradoras.id, { onDelete: 'cascade' }),
  passwordHash: text('password_hash').notNull(),
  type: text('type').notNull().default('permanent'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const permissoesSeccao = sqliteTable('permissoes_seccao', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  nomeSecao: text('nome_secao').notNull(),
  usuarioEmail: text('usuario_email').notNull(),
  ativo: integer('ativo', { mode: 'boolean' }).default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const parcerias = sqliteTable('parcerias', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(),
  link: text('link'),
  website: text('website'),
  coupon: text('coupon'),
  description: text('description'),
  imagem: text('imagem'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const empreendedoras = sqliteTable('empreendedoras', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(),
  feitoPor: text('feito_por'),
  frase: text('frase'),
  categoria: text('categoria'),
  instagram: text('instagram'),
  logoUrl: text('logo_url'),
  website: text('website'),
  bio: text('bio'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const solicitacoes = sqliteTable('solicitacoes', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  tipo: text('tipo').notNull(),
  nome: text('nome').notNull(),
  email: text('email').notNull(),
  telefone: text('telefone'),
  whatsapp: text('whatsapp'),
  fotoUrl: text('foto_url'),
  carteirinhaUrl: text('carteirinha_url'),
  site: text('site'),
  instagram: text('instagram'),
  mensagem: text('mensagem'),
  enderecoCompleto: text('endereco_completo'),
  status: text('status').default('pendente'),
  approvedAt: integer('approved_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const carteirinhas = sqliteTable('carteirinhas', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  solicitacaoId: text('solicitacao_id').references(() => solicitacoes.id, { onDelete: 'cascade' }),
  colaboradoraId: text('colaboradora_id').references(() => colaboradoras.id, { onDelete: 'set null' }),
  url: text('url').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const escritoras = sqliteTable('escritoras', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  nome: text('nome').notNull(),
  livroTitulo: text('livro_titulo').notNull(),
  genero: text('genero'),
  sinopse: text('sinopse'),
  instagram: text('instagram'),
  linkCompra: text('link_compra'),
  capaUrl: text('capa_url'),
  site: text('site'),
  bio: text('bio'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const cronograma = sqliteTable('cronograma', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(),
  date: text('date'),
  notes: text('notes'),
  imageUrl: text('image_url'),
  ano: integer('ano'),
  status: text('status').default('ativo'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const votacaoConfig = sqliteTable('votacao_config', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  ativa: integer('ativa', { mode: 'boolean' }).default(false),
  prazo: text('prazo'),
  permitirSugestoes: integer('permitir_sugestoes', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const votacoesHistorico = sqliteTable('votacoes_historico', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  periodo: text('periodo').notNull(),
  vencedorTitulo: text('vencedor_titulo').notNull(),
  vencedorAutor: text('vencedor_autor').notNull(),
  vencedorVotos: integer('vencedor_votos').default(0),
  totalVotos: integer('total_votos').default(0),
  porcentagem: integer('porcentagem').default(0),
  encerradoEm: integer('encerrado_em', { mode: 'timestamp' }).defaultNow(),
});

export const resenhas = sqliteTable('resenhas', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(),
  book: text('book'),
  author: text('author'),
  content: text('content'),
  rating: real('rating'),
  imageUrl: text('image_url'),
  publishedAt: text('published_at'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const sorteiosParticipantes = sqliteTable('sorteios_participantes', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  nome: text('nome').notNull(),
  participanteEmail: text('participante_email'),
  mesBase: text('mes_base').notNull(), // ex: "2026-04"
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const sorteiosHistorico = sqliteTable('sorteios_historico', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  nome: text('nome').notNull(),
  premio: text('premio').notNull(),
  mesBase: text('mes_base').notNull(),
  dataSorteio: integer('data_sorteio', { mode: 'timestamp' }).defaultNow(),
  fotoUrl: text('foto_url'),
});

export const sorteiosPremios = sqliteTable('sorteios_premios', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  premio: text('premio').notNull(),
  fotoUrl: text('foto_url'),
  mesBase: text('mes_base').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const sorteiosConfig = sqliteTable('sorteios_config', {
  id: integer('id').primaryKey(),
  mesBase: text('mes_base').notNull(),
  urnaAberta: integer('urna_aberta').default(1).notNull(),
  fotoUrl: text('foto_url'),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).defaultNow(),
});

export const podcasts = sqliteTable('podcasts', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  titulo: text('titulo').notNull(),
  convidada: text('convidada'),
  duracao: text('duracao'),
  data: text('data'),
  resumo: text('resumo'),
  audioUrl: text('audio_url'),
  spotifyUrl: text('spotify_url'),
  youtubeUrl: text('youtube_url'),
  imageUrl: text('image_url'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const rodaonline = sqliteTable('rodaonline', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(),
  book: text('book'),
  author: text('author'),
  date: integer('date', { mode: 'timestamp' }),
  link: text('link'),
  description: text('description'),
  imageUrl: text('image_url'),
  videoUrl: text('video_url'),
  linkDrive: text('link_drive'),
  status: text('status').default('ativo'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const reflexoesRodaOnline = sqliteTable('reflexoes_roda_online', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  rodaId: text('roda_id').notNull(),
  autoraNome: text('autora_nome').notNull(),
  autoraEmail: text('autora_email'),
  texto: text('texto').notNull(),
  likes: integer('likes').default(0).notNull(),
  replyToId: text('reply_to_id'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const livroDoMes = sqliteTable('livro_do_mes', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  mes: text('mes'),
  num: integer('num'),
  ano: integer('ano'),
  livro: text('livro'),
  autora: text('autora'),
  foto: text('foto'),
  sinopse: text('sinopse'),
  tag: text('tag'),
  diaEncontro: text('dia_encontro'),
  horarioEncontro: text('horario_encontro'),
  confirmado: integer('confirmado', { mode: 'boolean' }).default(false),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).defaultNow(),
});

export const dicas = sqliteTable('dicas', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  categoria: text('categoria').default('Leitura'),
  titulo: text('titulo').notNull(),
  descricao: text('descricao').notNull(),
  imagem: text('imagem'),
  textoCompleto: text('texto_completo'),
  iconName: text('icon_name').default('BookOpen'),
  autoraNome: text('autora_nome'),
  curtidas: integer('curtidas').default(0).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const dicasCurtidas = sqliteTable('dicas_curtidas', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  dicaId: text('dica_id').notNull().references(() => dicas.id, { onDelete: 'cascade' }),
  usuarioEmail: text('usuario_email').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const leituras = sqliteTable('leituras', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text('title').notNull(),
  author: text('author'),
  link: text('link'),
  linkLive: text('link_live'),
  linkDrive: text('link_drive'),
  imageUrl: text('image_url'),
  data: text('data'),
  status: text('status').default('ativo'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const calendarioUserSettings = sqliteTable('calendario_user_settings', {
  email: text('email').primaryKey(),
  literaryGoal: integer('literary_goal').default(12),
  monthlyGoal: integer('monthly_goal').default(2),
  goalsByYear: text('goals_by_year').default('{}'),
  appTheme: text('app_theme').default('papel'),
  avatarFrame: text('avatar_frame').default('none'),
  updatedAt: text('updated_at'),
});

export const calendarioReadingData = sqliteTable('reading_data', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: text('user_id'),
  email: text('email').notNull(),
  bookName: text('book_name').notNull(),
  author: text('author'),
  authorName: text('author_name'),
  rating: real('rating'),
  coverUrl: text('cover_url'),
  genre: text('genre'),
  format: text('format'),
  owned: integer('owned', { mode: 'boolean' }).default(false),
  review: text('review'),
  notes: text('notes'),
  synopsis: text('synopsis'),
  totalPages: integer('total_pages').default(0),
  currentPage: integer('current_page').default(0),
  currentChapter: integer('current_chapter').default(0),
  totalChapters: integer('total_chapters').default(0),
  progressPercent: real('progress_percent').default(0),
  status: text('status'),
  startDate: text('start_date'),
  endDate: text('end_date'),
  finishMonth: integer('finish_month'),
  year: integer('year'),
  month: integer('month'),
  importBatchId: text('import_batch_id'),
  source: text('source'),
  isbn: text('isbn'),
  fileName: text('file_name'),
  fileType: text('file_type'),
  sortOrder: integer('sort_order').default(0),
  createdAt: text('created_at'),
});

export const calendarioBookReviews = sqliteTable('book_reviews', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: text('user_id').notNull(),
  title: text('title').notNull(),
  rating: real('rating').default(0),
  coverUrl: text('cover_url'),
  totalPages: integer('total_pages').default(0),
  genre: text('genre'),
  review: text('review'),
  year: integer('year'),
  month: integer('month'),
  createdAt: text('created_at'),
});

export const calendarioImportBatches = sqliteTable('calendario_import_batches', {
  id: text('id').primaryKey(),
  userEmail: text('user_email').notNull(),
  source: text('source').notNull(),
  fileName: text('file_name'),
  importedCount: integer('imported_count').default(0),
  createdAt: text('created_at'),
});

export const calendarioHighlights = sqliteTable('reading_highlights', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userEmail: text('user_email').notNull(),
  bookName: text('book_name').notNull(),
  readingId: integer('reading_id'),
  quoteText: text('quote_text').notNull(),
  noteText: text('note_text'),
  pageNumber: integer('page_number'),
  percent: real('percent'),
  color: text('color').default('aqua'),
  translatedText: text('translated_text'),
  createdAt: text('created_at'),
});

export const calendarioProgressLogs = sqliteTable('reading_progress_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userEmail: text('user_email').notNull(),
  bookName: text('book_name').notNull(),
  pagesRead: integer('pages_read').default(0),
  currentPage: integer('current_page').default(0),
  percent: real('percent').default(0),
  chapter: integer('chapter').default(0),
  note: text('note'),
  createdAt: text('created_at'),
});

export const calendarioFeedPosts = sqliteTable('reading_feed_posts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userEmail: text('user_email').notNull(),
  userName: text('user_name').notNull(),
  userAvatar: text('user_avatar'),
  userFrame: text('user_frame').default('none'),
  bookName: text('book_name').notNull(),
  bookAuthor: text('book_author'),
  bookCover: text('book_cover'),
  postType: text('post_type').default('progresso'),
  content: text('content').notNull(),
  rating: real('rating'),
  progressPercent: real('progress_percent'),
  currentPage: integer('current_page'),
  totalPages: integer('total_pages'),
  groupTag: text('group_tag'),
  createdAt: text('created_at'),
});

export const calendarioFeedComments = sqliteTable('reading_feed_comments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  postId: integer('post_id').notNull(),
  userEmail: text('user_email').notNull(),
  userName: text('user_name').notNull(),
  userAvatar: text('user_avatar'),
  message: text('message').notNull(),
  createdAt: text('created_at'),
});

export const calendarioFeedReactions = sqliteTable('reading_feed_reactions', {
  postId: integer('post_id').notNull(),
  userEmail: text('user_email').notNull(),
  reaction: text('reaction').notNull(),
  createdAt: text('created_at'),
}, (table) => ({
  pk: primaryKey({ columns: [table.postId, table.userEmail, table.reaction] }),
}));

export const calendarioShelfLists = sqliteTable('shelf_lists', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userEmail: text('user_email').notNull(),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').default(0),
});

export const calendarioShelfFavorites = sqliteTable('shelf_favorites', {
  userEmail: text('user_email').notNull(),
  readingId: integer('reading_id').notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userEmail, table.readingId] }),
}));

export const calendarioShelfListBooks = sqliteTable('shelf_list_books', {
  listId: integer('list_id').notNull(),
  readingId: integer('reading_id').notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.listId, table.readingId] }),
}));

export const reflexoesLobos = sqliteTable('reflexoes_lobos', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  leituraId: text('leitura_id').references(() => leituras.id, { onDelete: 'cascade' }),
  autoraNome: text('autora_nome').notNull(),
  autoraEmail: text('autora_email'),
  texto: text('texto').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const arquivos = sqliteTable('arquivos', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  nome: text('nome').notNull(),
  mimeType: text('mime_type').notNull(),
  tamanho: integer('tamanho').notNull(),
  dados: blob('dados', { mode: 'buffer' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const comentarios = sqliteTable('comentarios', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  livroDoMesId: text('livro_do_mes_id').references(() => livroDoMes.id, { onDelete: 'cascade' }),
  resenhaId: text('resenha_id').references(() => resenhas.id, { onDelete: 'cascade' }),
  dicaId: text('dica_id').references(() => dicas.id, { onDelete: 'cascade' }),
  autoraNome: text('autora_nome').notNull(),
  autoraEmail: text('autora_email'),
  texto: text('texto').notNull(),
  fotoUrl: text('foto_url'),
  deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  likes: integer('likes').default(0).notNull(),
  replyToId: text('reply_to_id'),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const rodaVozes = sqliteTable('roda_vozes', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  sessionId: text('session_id').unique().notNull(),
  titulo: text('titulo').default('Roda de Vozes'),
  status: text('status').default('ativa'), // ativa, pausada, encerrada
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).defaultNow(),
});

export const participantesRodaVozes = sqliteTable('participantes_roda_vozes', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  rodaId: text('roda_id').notNull().references(() => rodaVozes.id, { onDelete: 'cascade' }),
  nome: text('nome').notNull(),
  ordem: integer('ordem').notNull(),
  falou: integer('falou', { mode: 'boolean' }).default(false),
  tempoUtilizado: integer('tempo_utilizado').default(0),
  minutosAdicionaisUsados: integer('minutos_adicionais_usados').default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const configModeracao = sqliteTable('config_moderacao', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  palavrasExtras: text('palavras_extras').default(''),
  palavrasRemovidasBase: text('palavras_removidas_base').default(''),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).defaultNow(),
});

export const produtos = sqliteTable('produtos', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name').notNull(),
  description: text('description'),
  price: integer('price').notNull(), // Preço em centavos
  imageUrl: text('image_url'),
  category: text('category').notNull(),
  badge: text('badge'),
  stock: integer('stock').default(0),
  active: integer('active', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const lojinhaConfig = sqliteTable('lojinha_config', {
  id: integer('id').primaryKey(), // ID 1 fixo
  emBreve: integer('em_breve', { mode: 'boolean' }).default(true).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).defaultNow(),
});

export const conchinhasExtrato = sqliteTable('conchinhas_extrato', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  colaboradoraId: text('colaboradora_id').references(() => colaboradoras.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  acao: text('acao').notNull(),
  descricao: text('descricao').notNull(),
  pontos: integer('pontos').notNull(),
  diaRef: text('dia_ref').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).defaultNow(),
});

export const livrosRelations = relations(livros, ({ many }) => ({
  votacoes: many(votacoes),
}));

export const votacoesRelations = relations(votacoes, ({ one }) => ({
  livro: one(livros, {
    fields: [votacoes.livro_id],
    references: [livros.id],
  }),
}));
