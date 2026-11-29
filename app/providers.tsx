"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { SessionProvider } from "next-auth/react";

export type AppLocale = "sw" | "en" | "fr" | "ru" | "zh" | "it";
type Theme = "light" | "dark";
type TranslationKey = string;

const translations: Record<TranslationKey, Partial<Record<AppLocale, string>>> = {
  "Dashibodi": { en: "Dashboard", fr: "Tableau de bord", ru: "Панель управления", zh: "仪表板", it: "Dashboard" },
  "Muhtasari": { en: "Overview", fr: "Vue d’ensemble", ru: "Обзор", zh: "概览", it: "Panoramica" },
  "Wapangaji": { en: "Tenants", fr: "Locataires", ru: "Арендаторы", zh: "租户", it: "Inquilini" },
  "Malipo": { en: "Payments", fr: "Paiements", ru: "Платежи", zh: "付款", it: "Pagamenti" },
  "Ukumbusho": { en: "Reminders", fr: "Rappels", ru: "Напоминания", zh: "提醒", it: "Promemoria" },
  "MENYU KUU": { en: "MAIN MENU", fr: "MENU PRINCIPAL", ru: "ГЛАВНОЕ МЕНЮ", zh: "主菜单", it: "MENU PRINCIPALE" },
  "Unahitaji msaada?": { en: "Need help?", fr: "Besoin d’aide ?", ru: "Нужна помощь?", zh: "需要帮助？", it: "Hai bisogno di aiuto?" },
  "Tuko hapa kukusaidia kusimamia nyumba zako.": { en: "We’re here to help you manage your properties.", fr: "Nous sommes là pour vous aider à gérer vos logements.", ru: "Мы поможем вам управлять недвижимостью.", zh: "我们随时为您提供房产管理帮助。", it: "Siamo qui per aiutarti a gestire i tuoi immobili." },
  "Mwenye nyumba": { en: "Landlord", fr: "Propriétaire", ru: "Арендодатель", zh: "房东", it: "Proprietario" },
  "Fungua menyu": { en: "Open menu", fr: "Ouvrir le menu", ru: "Открыть меню", zh: "打开菜单", it: "Apri menu" },
  "Arifa 3": { en: "3 notifications", fr: "3 notifications", ru: "3 уведомления", zh: "3 条通知", it: "3 notifiche" },
  "Menyu ya akaunti": { en: "Account menu", fr: "Menu du compte", ru: "Меню аккаунта", zh: "账户菜单", it: "Menu account" },
  "Profile": { en: "Profile", fr: "Profil", ru: "Профиль", zh: "个人资料", it: "Profilo" },
  "Logout": { en: "Log out", fr: "Déconnexion", ru: "Выйти", zh: "退出登录", it: "Esci" },
  "Habari za asubuhi,": { en: "Good morning,", fr: "Bonjour,", ru: "Доброе утро,", zh: "早上好，", it: "Buongiorno," },
  "Huu hapa muhtasari wa nyumba zako kwa mwezi huu.": { en: "Here is your property summary for this month.", fr: "Voici le résumé de vos logements pour ce mois-ci.", ru: "Сводка по вашей недвижимости за этот месяц.", zh: "这是您本月的房产概览。", it: "Ecco il riepilogo dei tuoi immobili per questo mese." },
  "Ongeza mpangaji": { en: "Add tenant", fr: "Ajouter un locataire", ru: "Добавить арендатора", zh: "添加租户", it: "Aggiungi inquilino" },
  "MAPATO YA MWEZI": { en: "MONTHLY INCOME", fr: "REVENUS DU MOIS", ru: "ДОХОД ЗА МЕСЯЦ", zh: "本月收入", it: "ENTRATE MENSILI" },
  "Hakuna data ya mwezi uliopita": { en: "No data for the previous month", fr: "Aucune donnée pour le mois précédent", ru: "Нет данных за предыдущий месяц", zh: "没有上月数据", it: "Nessun dato per il mese precedente" },
  "WAPANGAJI WOTE": { en: "ALL TENANTS", fr: "TOUS LES LOCATAIRES", ru: "ВСЕ АРЕНДАТОРЫ", zh: "所有租户", it: "TUTTI GLI INQUILINI" },
  "wapangaji": { en: "tenants", fr: "locataires", ru: "арендаторов", zh: "位租户", it: "inquilini" },
  "katika majengo": { en: "across properties", fr: "dans les logements", ru: "в объектах", zh: "处房产", it: "in immobili" },
  "WAMELIPA KODI": { en: "RENT PAID", fr: "LOYERS PAYÉS", ru: "АРЕНДА ОПЛАЧЕНА", zh: "租金已付", it: "AFFITTO PAGATO" },
  "WAMADENI": { en: "PAYMENTS DUE", fr: "PAIEMENTS DUS", ru: "ОЖИДАЮТ ОПЛАТЫ", zh: "待付款", it: "PAGAMENTI DOVUTI" },
  "Muhtasari wa kodi": { en: "Rent overview", fr: "Résumé des loyers", ru: "Сводка по аренде", zh: "租金概览", it: "Riepilogo affitti" },
  "Maendeleo ya kodi kwa kipindi chote cha mkataba": { en: "Rent progress over the full lease term", fr: "Progression du loyer sur toute la durée du bail", ru: "Прогресс оплаты за весь срок аренды", zh: "整个租期的租金进度", it: "Progressi dell'affitto per l'intera durata del contratto" },
  "Wapangaji wanaohitaji ufuatiliaji": { en: "Tenants needing follow-up", fr: "Locataires à suivre", ru: "Арендаторы, требующие внимания", zh: "需要跟进的租户", it: "Inquilini da seguire" },
  "Vikumbusho vya karibu": { en: "Upcoming reminders", fr: "Rappels à venir", ru: "Предстоящие напоминания", zh: "即将到来的提醒", it: "Promemoria imminenti" },
  "Wapangaji wangu": { en: "My tenants", fr: "Mes locataires", ru: "Мои арендаторы", zh: "我的租户", it: "I miei inquilini" },
  "Orodha ya wapangaji na hali ya malipo yao": { en: "Tenant list and payment status", fr: "Liste des locataires et état des paiements", ru: "Список арендаторов и статус оплаты", zh: "租户列表及付款状态", it: "Elenco inquilini e stato dei pagamenti" },
  "Tafuta mpangaji au chumba": { en: "Search tenants or rooms", fr: "Rechercher des locataires ou des chambres", ru: "Поиск арендаторов или комнат", zh: "搜索租户或房间", it: "Cerca inquilini o stanze" },
  "Tafuta mpangaji...": { en: "Search tenants...", fr: "Rechercher des locataires...", ru: "Поиск арендаторов...", zh: "搜索租户...", it: "Cerca inquilini..." },
  "Wote": { en: "All", fr: "Tous", ru: "Все", zh: "全部", it: "Tutti" },
  "Wanaodaiwa": { en: "Due", fr: "À payer", ru: "Ожидают оплаты", zh: "待付", it: "Da pagare" },
  "MPANGAJI": { en: "TENANT", fr: "LOCATAIRE", ru: "АРЕНДАТОР", zh: "租户", it: "INQUILINO" },
  "CHUMBA / JENGO": { en: "ROOM / PROPERTY", fr: "CHAMBRE / LOGEMENT", ru: "КОМНАТА / ОБЪЕКТ", zh: "房间 / 房产", it: "STANZA / IMMOBILE" },
  "KODI YA MWEZI": { en: "MONTHLY RENT", fr: "LOYER MENSUEL", ru: "АРЕНДА В МЕСЯЦ", zh: "月租", it: "AFFITTO MENSILE" },
  "TAREHE YA KULIPA": { en: "PAYMENT DATE", fr: "DATE DE PAIEMENT", ru: "ДАТА ПЛАТЕЖА", zh: "付款日期", it: "DATA DI PAGAMENTO" },
  "HALI": { en: "STATUS", fr: "ÉTAT", ru: "СТАТУС", zh: "状态", it: "STATO" },
  "Rekodi malipo": { en: "Record payment", fr: "Enregistrer le paiement", ru: "Записать платеж", zh: "记录付款", it: "Registra pagamento" },
  "Tazama wasifu": { en: "View profile", fr: "Voir le profil", ru: "Посмотреть профиль", zh: "查看资料", it: "Visualizza profilo" },
  "Inaonyesha": { en: "Showing", fr: "Affichage de", ru: "Показано", zh: "显示", it: "Visualizzati" },
  "kati ya": { en: "of", fr: "sur", ru: "из", zh: "/", it: "di" },
  "Orodha yote": { en: "View all", fr: "Tout afficher", ru: "Показать все", zh: "查看全部", it: "Mostra tutto" },
  "Majengo": { en: "Properties", fr: "Logements", ru: "Недвижимость", zh: "房产", it: "Immobili" },
  "Dhibiti majengo, vyumba na hadhi zao.": { en: "Manage properties, rooms, and their status.", fr: "Gérez les logements, les chambres et leur état.", ru: "Управляйте объектами, комнатами и их статусом.", zh: "管理房产、房间及其状态。", it: "Gestisci immobili, stanze e il loro stato." },
  "Ongeza Jengo Jipya": { en: "Add a property", fr: "Ajouter un logement", ru: "Добавить объект", zh: "添加房产", it: "Aggiungi immobile" },
  "Vyumba vyote": { en: "Total rooms", fr: "Toutes les chambres", ru: "Всего комнат", zh: "房间总数", it: "Totale stanze" },
  "Vilivyokaliwa": { en: "Occupied", fr: "Occupées", ru: "Занято", zh: "已入住", it: "Occupate" },
  "Vilivyo wazi": { en: "Vacant", fr: "Disponibles", ru: "Свободно", zh: "空置", it: "Libere" },
  "Ghairi": { en: "Cancel", fr: "Annuler", ru: "Отмена", zh: "取消", it: "Annulla" },
  "Funga dirisha": { en: "Close dialog", fr: "Fermer la fenêtre", ru: "Закрыть окно", zh: "关闭窗口", it: "Chiudi finestra" },
  "Jina kamili": { en: "Full name", fr: "Nom complet", ru: "Полное имя", zh: "全名", it: "Nome completo" },
  "Namba ya simu": { en: "Phone number", fr: "Numéro de téléphone", ru: "Номер телефона", zh: "电话号码", it: "Numero di telefono" },
  "Barua pepe": { en: "Email address", fr: "Adresse e-mail", ru: "Электронная почта", zh: "电子邮箱", it: "Indirizzo email" },
  "Taarifa za mdhamini": { en: "Guarantor details", fr: "Informations du garant", ru: "Данные поручителя", zh: "担保人信息", it: "Dati del garante" },
  "Jina la mdhamini": { en: "Guarantor name", fr: "Nom du garant", ru: "Имя поручителя", zh: "担保人姓名", it: "Nome del garante" },
  "Simu ya mdhamini": { en: "Guarantor phone", fr: "Téléphone du garant", ru: "Телефон поручителя", zh: "担保人电话", it: "Telefono del garante" },
  "Mtu wa dharura": { en: "Emergency contact", fr: "Contact d’urgence", ru: "Экстренный контакт", zh: "紧急联系人", it: "Contatto di emergenza" },
  "Chagua chumba": { en: "Choose a room", fr: "Choisir une chambre", ru: "Выберите комнату", zh: "选择房间", it: "Seleziona una stanza" },
  "Kodi kwa mwezi (TZS)": { en: "Monthly rent (TZS)", fr: "Loyer mensuel (TZS)", ru: "Аренда в месяц (TZS)", zh: "月租 (TZS)", it: "Affitto mensile (TZS)" },
  "Tarehe ya kuanza kodi": { en: "Lease start date", fr: "Date de début du bail", ru: "Дата начала аренды", zh: "租约开始日期", it: "Data inizio affitto" },
  "Tarehe ya kuisha kodi": { en: "Lease end date", fr: "Date de fin du bail", ru: "Дата окончания аренды", zh: "租约结束日期", it: "Data fine affitto" },
  "Malipo ya mwezi": { en: "Monthly payment", fr: "Paiement mensuel", ru: "Ежемесячный платеж", zh: "月度付款", it: "Pagamento mensile" },
  "Njia ya malipo": { en: "Payment method", fr: "Mode de paiement", ru: "Способ оплаты", zh: "付款方式", it: "Metodo di pagamento" },
  "Chagua njia ya malipo": { en: "Select a payment method", fr: "Choisir un mode de paiement", ru: "Выберите способ оплаты", zh: "选择付款方式", it: "Seleziona un metodo di pagamento" },
  "Thibitisha malipo": { en: "Confirm payment", fr: "Confirmer le paiement", ru: "Подтвердить платеж", zh: "确认付款", it: "Conferma pagamento" },
  "Wasiliana nasi": { en: "Contact us", fr: "Contactez-nous", ru: "Связаться с нами", zh: "联系我们", it: "Contattaci" },
  "MSAADA WA MPANGAJILINK": { en: "MPANGAJILINK SUPPORT", fr: "ASSISTANCE MPANGAJILINK", ru: "ПОДДЕРЖКА MPANGAJILINK", zh: "MPANGAJILINK 支持", it: "ASSISTENZA MPANGAJILINK" },
  "Tuma ujumbe": { en: "Send message", fr: "Envoyer le message", ru: "Отправить сообщение", zh: "发送消息", it: "Invia messaggio" },
  "Mada": { en: "Subject", fr: "Sujet", ru: "Тема", zh: "主题", it: "Oggetto" },
  "Ujumbe": { en: "Message", fr: "Message", ru: "Сообщение", zh: "消息", it: "Messaggio" },
  "Giza": { en: "Dark mode", fr: "Mode sombre", ru: "Тёмная тема", zh: "深色模式", it: "Modalità scura" },
  "Mwanga": { en: "Light mode", fr: "Mode clair", ru: "Светлая тема", zh: "浅色模式", it: "Modalità chiara" },
  "Lugha": { en: "Language", fr: "Langue", ru: "Язык", zh: "语言", it: "Lingua" },
  "WANAODAIWA": { en: "PAYMENTS DUE", fr: "PAIEMENTS DUS", ru: "ОЖИДАЮТ ОПЛАТЫ", zh: "待付款", it: "PAGAMENTI DOVUTI" },
  "Hali ya malipo ya mwezi wa Novemba": { en: "Payment status for November", fr: "État des paiements de novembre", ru: "Статус платежей за ноябрь", zh: "十一月付款状态", it: "Stato dei pagamenti di novembre" },
  "Wamelipa": { en: "Paid", fr: "Payé", ru: "Оплачено", zh: "已付", it: "Pagato" },
  "Hawajalipa": { en: "Unpaid", fr: "Impayé", ru: "Не оплачено", zh: "未付", it: "Non pagato" },
  "Inakaribia": { en: "Upcoming", fr: "À venir", ru: "Скоро", zh: "即将到期", it: "In scadenza" },
  "Jumla ya kodi inayotarajiwa": { en: "Expected total rent", fr: "Loyer total prévu", ru: "Ожидаемая сумма аренды", zh: "预计租金总额", it: "Affitto totale previsto" },
  "Hakuna mkataba unaokaribia kuisha.": { en: "No leases are nearing expiry.", fr: "Aucun bail n’arrive à échéance.", ru: "Срок аренды не истекает.", zh: "暂无即将到期的租约。", it: "Nessun contratto è in scadenza." },
  "Angalia vikumbusho vyote": { en: "View all reminders", fr: "Voir tous les rappels", ru: "Посмотреть все напоминания", zh: "查看所有提醒", it: "Vedi tutti i promemoria" },
  "Jina la jengo": { en: "Property name", fr: "Nom du logement", ru: "Название объекта", zh: "房产名称", it: "Nome immobile" },
  "Eneo la Dar es Salaam": { en: "Location in Dar es Salaam", fr: "Emplacement à Dar es Salaam", ru: "Расположение в Дар-эс-Саламе", zh: "达累斯萨拉姆位置", it: "Posizione a Dar es Salaam" },
  "Idadi ya vyumba": { en: "Number of rooms", fr: "Nombre de chambres", ru: "Количество комнат", zh: "房间数量", it: "Numero di stanze" },
  "Kodi ya msingi (TZS)": { en: "Base rent (TZS)", fr: "Loyer de base (TZS)", ru: "Базовая аренда (TZS)", zh: "基础租金 (TZS)", it: "Affitto base (TZS)" },
  "Ongeza jengo": { en: "Add property", fr: "Ajouter un logement", ru: "Добавить объект", zh: "添加房产", it: "Aggiungi immobile" },
  "NIDA / namba ya kitambulisho": { en: "NIDA / identity number", fr: "NIDA / numéro d’identité", ru: "NIDA / номер удостоверения", zh: "NIDA / 身份证号码", it: "NIDA / numero identificativo" },
  "Jina la mtu wa dharura": { en: "Emergency contact name", fr: "Nom du contact d’urgence", ru: "Имя экстренного контакта", zh: "紧急联系人姓名", it: "Nome contatto di emergenza" },
  "Simu ya dharura": { en: "Emergency phone", fr: "Téléphone d’urgence", ru: "Телефон экстренного контакта", zh: "紧急联系电话", it: "Telefono di emergenza" },
  "Namba ya muamala (si lazima)": { en: "Transaction reference (optional)", fr: "Référence de transaction (facultatif)", ru: "Номер транзакции (необязательно)", zh: "交易编号（可选）", it: "Riferimento transazione (facoltativo)" },
  "Tarehe ya malipo": { en: "Payment date", fr: "Date de paiement", ru: "Дата платежа", zh: "付款日期", it: "Data di pagamento" },
  "Mwezi wa kodi": { en: "Billing month", fr: "Mois facturé", ru: "Расчётный месяц", zh: "计费月份", it: "Mese di fatturazione" },
  "Mwezi wa kuanzia": { en: "Starting month", fr: "Mois de début", ru: "Начальный месяц", zh: "开始月份", it: "Mese iniziale" },
  "Idadi ya Miezi": { en: "Number of months", fr: "Nombre de mois", ru: "Количество месяцев", zh: "月数", it: "Numero di mesi" },
  "Kiasi cha mkupuo (TZS)": { en: "Lump-sum amount (TZS)", fr: "Montant forfaitaire (TZS)", ru: "Сумма оплаты (TZS)", zh: "一次性金额 (TZS)", it: "Importo complessivo (TZS)" },
  "Simu": { en: "Phone", fr: "Téléphone", ru: "Телефон", zh: "电话", it: "Telefono" },
  "Mdhamini": { en: "Guarantor", fr: "Garant", ru: "Поручитель", zh: "担保人", it: "Garante" },
  "Wasifu wa mpangaji": { en: "Tenant profile", fr: "Profil du locataire", ru: "Профиль арендатора", zh: "租户资料", it: "Profilo inquilino" },
  "MALIPO YA Kodi": { en: "PAYMENT MANAGEMENT", fr: "GESTION DES PAIEMENTS", ru: "УПРАВЛЕНИЕ ПЛАТЕЖАМИ", zh: "付款管理", it: "GESTIONE PAGAMENTI" },
  "Fuatilia miamala na deni za wapangaji.": { en: "Track transactions and tenant balances.", fr: "Suivez les transactions et les soldes des locataires.", ru: "Отслеживайте платежи и задолженности арендаторов.", zh: "跟踪交易和租户欠款。", it: "Monitora le transazioni e i saldi degli inquilini." },
  "Miamala ya kodi": { en: "Rent transactions", fr: "Transactions de loyer", ru: "Операции по аренде", zh: "租金交易", it: "Transazioni affitto" },
  "Orodha ya shughuli za hivi karibuni": { en: "Recent activity", fr: "Activité récente", ru: "Последние операции", zh: "近期活动", it: "Attività recenti" },
  "KIASI": { en: "AMOUNT", fr: "MONTANT", ru: "СУММА", zh: "金额", it: "IMPORTO" },
  "NJIA": { en: "METHOD", fr: "MODE", ru: "СПОСОБ", zh: "方式", it: "METODO" },
  "KUMBUKUMBU": { en: "REFERENCE", fr: "RÉFÉRENCE", ru: "НАЗНАЧЕНИЕ", zh: "参考编号", it: "RIFERIMENTO" },
  "TAREHE": { en: "DATE", fr: "DATE", ru: "ДАТА", zh: "日期", it: "DATA" },
  "UKUMBUSHO WA Kodi": { en: "RENT REMINDERS", fr: "RAPPELS DE LOYER", ru: "НАПОМИНАНИЯ ОБ АРЕНДЕ", zh: "租金提醒", it: "PROMEMORIA AFFITTO" },
  "Wanaokaribia kuisha": { en: "Expiring soon", fr: "Bientôt à échéance", ru: "Скоро истекает", zh: "即将到期", it: "In scadenza" },
  "Siku 3–4 kabla ya tarehe ya mwisho": { en: "3–4 days before the end date", fr: "3–4 jours avant la date de fin", ru: "За 3–4 дня до окончания", zh: "到期前 3–4 天", it: "3–4 giorni prima della scadenza" },
  "Waliochelewa": { en: "Overdue", fr: "En retard", ru: "Просрочено", zh: "已逾期", it: "Scaduti" },
  "Ufuatiliaji wa mara moja": { en: "Follow-up required", fr: "Suivi nécessaire", ru: "Требуется внимание", zh: "需要跟进", it: "Richiede attenzione" },
  "Nakili Ujumbe": { en: "Copy message", fr: "Copier le message", ru: "Скопировать сообщение", zh: "复制消息", it: "Copia messaggio" },
  "Tuma WhatsApp": { en: "Send WhatsApp", fr: "Envoyer sur WhatsApp", ru: "Отправить в WhatsApp", zh: "发送 WhatsApp", it: "Invia WhatsApp" },
  "Sajili Mpangaji Mpya": { en: "Register new tenant", fr: "Inscrire un nouveau locataire", ru: "Зарегистрировать арендатора", zh: "登记新租户", it: "Registra nuovo inquilino" },
  "Orodha ya wapangaji": { en: "Tenant list", fr: "Liste des locataires", ru: "Список арендаторов", zh: "租户列表", it: "Elenco inquilini" },
  "Chumba": { en: "Room", fr: "Chambre", ru: "Комната", zh: "房间", it: "Stanza" },
  "KODI": { en: "RENT", fr: "LOYER", ru: "АРЕНДА", zh: "租金", it: "AFFITTO" },
  "KUANZA": { en: "START", fr: "DÉBUT", ru: "НАЧАЛО", zh: "开始", it: "INIZIO" },
  "KUISHIA": { en: "END", fr: "FIN", ru: "КОНЕЦ", zh: "结束", it: "FINE" },
  "USIMAMIZI WA NYUMBA": { en: "PROPERTY MANAGEMENT", fr: "GESTION IMMOBILIÈRE", ru: "УПРАВЛЕНИЕ НЕДВИЖИМОСТЬЮ", zh: "房产管理", it: "GESTIONE IMMOBILIARE" },
  "USIMAMIZI WA WAPANGAJI": { en: "TENANT MANAGEMENT", fr: "GESTION DES LOCATAIRES", ru: "УПРАВЛЕНИЕ АРЕНДАТОРАМИ", zh: "租户管理", it: "GESTIONE INQUILINI" },
  "Orodha kamili na maelezo ya wapangaji.": { en: "Full tenant list and details.", fr: "Liste complète et détails des locataires.", ru: "Полный список арендаторов и сведения о них.", zh: "完整的租户列表和详细信息。", it: "Elenco completo e dettagli degli inquilini." },
  "Tafuta wapangaji": { en: "Search tenants", fr: "Rechercher des locataires", ru: "Поиск арендаторов", zh: "搜索租户", it: "Cerca inquilini" },
  "Tafuta jina, chumba au simu...": { en: "Search name, room, or phone...", fr: "Rechercher nom, chambre ou téléphone...", ru: "Поиск по имени, комнате или телефону...", zh: "搜索姓名、房间或电话...", it: "Cerca nome, stanza o telefono..." },
  "Rekodi Malipo Mapya": { en: "Record new payment", fr: "Enregistrer un paiement", ru: "Записать новый платеж", zh: "记录新付款", it: "Registra nuovo pagamento" },
  "IMALIPO WALIOLIPA": { en: "RENT COLLECTED", fr: "LOYERS ENCAISSÉS", ru: "АРЕНДА ПОЛУЧЕНА", zh: "已收租金", it: "AFFITTO RISCOSSO" },
  "DENI LA MWEZI": { en: "MONTHLY BALANCE DUE", fr: "SOLDE DÛ DU MOIS", ru: "ДОЛГ ЗА МЕСЯЦ", zh: "本月欠款", it: "SALDO MENSILE DOVUTO" },
  "MIAMALA": { en: "TRANSACTIONS", fr: "TRANSACTIONS", ru: "ОПЕРАЦИИ", zh: "交易", it: "TRANSAZIONI" },
  "Tengeneza invite link": { en: "Create invitation link", fr: "Créer un lien d’invitation", ru: "Создать ссылку-приглашение", zh: "创建邀请链接", it: "Crea link di invito" },
  "Alika mpangaji": { en: "Invite tenant", fr: "Inviter un locataire", ru: "Пригласить арендатора", zh: "邀请租户", it: "Invita inquilino" },
  "Email ya mpangaji": { en: "Tenant email", fr: "E-mail du locataire", ru: "Электронная почта арендатора", zh: "租户邮箱", it: "Email inquilino" },
  "Tuma mwaliko": { en: "Send invitation", fr: "Envoyer l’invitation", ru: "Отправить приглашение", zh: "发送邀请", it: "Invia invito" },
  "MALIPO YA KODI": { en: "RENT PAYMENTS", fr: "PAIEMENTS DE LOYER", ru: "ПЛАТЕЖИ ЗА АРЕНДУ", zh: "租金付款", it: "PAGAMENTI AFFITTO" },
  "Siku": { en: "Days", fr: "Jours", ru: "Дней", zh: "天", it: "Giorni" },
  "ukilinganisha na mwezi uliopita": { en: "compared with last month", fr: "par rapport au mois dernier", ru: "по сравнению с прошлым месяцем", zh: "与上月相比", it: "rispetto al mese scorso" },
  "kipindi hiki": { en: "this period", fr: "cette période", ru: "за этот период", zh: "本期", it: "questo periodo" },
  "hawajalipa": { en: "unpaid", fr: "impayés", ru: "не оплачено", zh: "未付款", it: "non pagati" },
  "malipo ya mwezi huu": { en: "this month’s payments", fr: "paiements de ce mois", ru: "платежи за этот месяц", zh: "本月付款", it: "pagamenti di questo mese" },
  "IMELIPWA": { en: "PAID", fr: "PAYÉ", ru: "ОПЛАЧЕНО", zh: "已付", it: "PAGATO" },
  "Chaguo zaidi": { en: "More options", fr: "Plus d’options", ru: "Дополнительные параметры", zh: "更多选项", it: "Altre opzioni" },
  "Takwimu za mwezi": { en: "Monthly statistics", fr: "Statistiques mensuelles", ru: "Статистика за месяц", zh: "月度统计", it: "Statistiche mensili" },
  "Una vikumbusho 3 vinavyohitaji kuangaliwa.": { en: "You have 3 reminders to review.", fr: "Vous avez 3 rappels à consulter.", ru: "У вас 3 напоминания.", zh: "您有 3 条提醒待查看。", it: "Hai 3 promemoria da controllare." },
  "Vikumbusho ni vya mfano; havijatumwa kwa mpangaji.": { en: "These are sample reminders and have not been sent.", fr: "Ces rappels sont des exemples et n’ont pas été envoyés.", ru: "Это примеры напоминаний, они не отправлялись.", zh: "这些是示例提醒，尚未发送给租户。", it: "Questi promemoria sono esempi e non sono stati inviati." },
  "Ripoti ya malipo itaongezwa kwenye toleo lijalo.": { en: "Payment reports are coming in a future release.", fr: "Les rapports de paiement seront disponibles dans une prochaine version.", ru: "Отчеты о платежах появятся в следующем выпуске.", zh: "付款报告将在后续版本中推出。", it: "I report di pagamento arriveranno in una versione futura." },
  "Hakuna mpangaji aliyepatikana kwa utafutaji huu.": { en: "No tenants match this search.", fr: "Aucun locataire ne correspond à cette recherche.", ru: "По этому запросу арендаторы не найдены.", zh: "未找到符合条件的租户。", it: "Nessun inquilino corrisponde alla ricerca." },
  "Taarifa zitahifadhiwa kwenye akaunti yako. Namba ya kitambulisho itasimbwa kwa njia fiche.": { en: "Details are saved to your account. The identity number is encrypted.", fr: "Les informations sont enregistrées dans votre compte. Le numéro d’identité est chiffré.", ru: "Данные сохраняются в аккаунте. Номер удостоверения шифруется.", zh: "信息将保存到账户中，身份证号码会加密。", it: "I dati vengono salvati nel tuo account. Il numero identificativo è crittografato." },
  "Hii ni rekodi ya mfano tu. Malipo hayathibitishwi wala kuhifadhiwa kwenye seva.": { en: "This is a sample record only. Payments are not verified or stored on the server.", fr: "Ceci est un exemple. Les paiements ne sont ni vérifiés ni enregistrés sur le serveur.", ru: "Это только пример. Платежи не проверяются и не сохраняются на сервере.", zh: "这只是示例记录，付款不会在服务器上验证或保存。", it: "Questo è solo un esempio. I pagamenti non vengono verificati né salvati sul server." },
  "MALIPO YA mwezi": { en: "MONTHLY PAYMENTS", fr: "PAIEMENTS MENSUELS", ru: "ЕЖЕМЕСЯЧНЫЕ ПЛАТЕЖИ", zh: "月度付款", it: "PAGAMENTI MENSILI" },
  "Vyumba vitaundwa kiotomatiki kwa msimbo wa jengo, kwa mfano A-01, A-02, A-03.": { en: "Rooms are created automatically using the property code, for example A-01, A-02, A-03.", fr: "Les chambres sont créées automatiquement avec le code du logement, par exemple A-01, A-02, A-03.", ru: "Комнаты создаются автоматически по коду объекта, например A-01, A-02, A-03.", zh: "系统将按房产代码自动创建房间，例如 A-01、A-02、A-03。", it: "Le stanze vengono create automaticamente con il codice immobile, ad esempio A-01, A-02, A-03." },
  "Fuatilia majengo, vyumba na hali zake.": { en: "Manage properties, rooms, and their status.", fr: "Gérez les logements, les chambres et leur état.", ru: "Управляйте объектами, комнатами и их статусом.", zh: "管理房产、房间及其状态。", it: "Gestisci immobili, stanze e il loro stato." },
  "USIMAMIZI RAHISI": { en: "EASY MANAGEMENT", fr: "GESTION SIMPLIFIÉE", ru: "ПРОСТОЕ УПРАВЛЕНИЕ", zh: "轻松管理", it: "GESTIONE SEMPLICE" },
  "Chuja wapangaji": { en: "Filter tenants", fr: "Filtrer les locataires", ru: "Фильтр арендаторов", zh: "筛选租户", it: "Filtra inquilini" },
  "Imeundwa kwa wamiliki wa nyumba Tanzania": { en: "Made for landlords in Tanzania", fr: "Conçu pour les propriétaires en Tanzanie", ru: "Создано для арендодателей Танзании", zh: "专为坦桑尼亚房东打造", it: "Creato per i proprietari in Tanzania" },
  "Tuma swali au maoni kwa timu ya msaada. Tutawasiliana nawe kupitia email ya akaunti yako.": { en: "Send a question or feedback to support. We’ll reply to your account email.", fr: "Envoyez une question ou un commentaire à l’assistance. Nous répondrons à l’adresse e-mail de votre compte.", ru: "Отправьте вопрос или отзыв в службу поддержки. Мы ответим на адрес электронной почты аккаунта.", zh: "向支持团队发送问题或反馈。我们会通过账户邮箱回复您。", it: "Invia una domanda o un feedback all’assistenza. Risponderemo all’email del tuo account." },
  "Taarifa za jengo zimehifadhiwa.": { en: "Property details saved.", fr: "Informations du logement enregistrées.", ru: "Данные объекта сохранены.", zh: "房产信息已保存。", it: "Dati dell’immobile salvati." },
  "Tarehe ya kuanza kodi lazima iwe baada ya tarehe ya kuanza.": { en: "The lease end date must be after the start date.", fr: "La date de fin du bail doit être postérieure à la date de début.", ru: "Дата окончания аренды должна быть позже даты начала.", zh: "租约结束日期必须晚于开始日期。", it: "La data di fine deve essere successiva alla data di inizio." },
  "Wapangaji wanaokaribia kuisha kodi na waliochelewa.": { en: "Tenants nearing lease expiry and overdue payments.", fr: "Locataires proches de la fin du bail et paiements en retard.", ru: "Арендаторы с истекающим сроком и просроченными платежами.", zh: "租约即将到期及逾期付款的租户。", it: "Inquilini prossimi alla scadenza e pagamenti in ritardo." },
  "Mwaliko umetengenezwa": { en: "Invitation created", fr: "Invitation créée", ru: "Приглашение создано", zh: "邀请已创建", it: "Invito creato" },
  "Kiungo cha mwaliko": { en: "Invitation link", fr: "Lien d’invitation", ru: "Ссылка-приглашение", zh: "邀请链接", it: "Link di invito" },
  "Nakili kiungo": { en: "Copy link", fr: "Copier le lien", ru: "Скопировать ссылку", zh: "复制链接", it: "Copia link" },
  "Imekamilika": { en: "Done", fr: "Terminé", ru: "Готово", zh: "完成", it: "Completato" },
  "Tarehe ya kuanza": { en: "Start date", fr: "Date de début", ru: "Дата начала", zh: "开始日期", it: "Data di inizio" },
  "Tarehe ya kuisha": { en: "End date", fr: "Date de fin", ru: "Дата окончания", zh: "结束日期", it: "Data di fine" },
  "Kodi ya kipindi": { en: "Lease total", fr: "Total du bail", ru: "Сумма за срок аренды", zh: "租期总额", it: "Totale contratto" },
  "Imelipwa jumla": { en: "Paid to date", fr: "Total payé", ru: "Всего оплачено", zh: "累计已付", it: "Totale pagato" },
  "Salio": { en: "Outstanding balance", fr: "Solde restant dû", ru: "Остаток задолженности", zh: "剩余欠款", it: "Saldo residuo" },
  "Deni linalobaki": { en: "Outstanding balance", fr: "Solde restant dû", ru: "Остаток задолженности", zh: "剩余欠款", it: "Saldo residuo" },
  "Jumla inayodaiwa": { en: "Total due", fr: "Total dû", ru: "Общая задолженность", zh: "应付总额", it: "Totale dovuto" },
  "Ongeza Malipo": { en: "Add payment", fr: "Ajouter un paiement", ru: "Добавить платёж", zh: "添加付款", it: "Aggiungi pagamento" },
  "Hali ya miezi": { en: "Paid months", fr: "Mois payés", ru: "Оплаченные месяцы", zh: "已付月数", it: "Mesi pagati" },
  "Amekamilisha kodi yote": { en: "Completed all rent", fr: "Tous les loyers sont payés", ru: "Вся аренда оплачена", zh: "已付清全部租金", it: "Affitto completamente pagato" },
  "Bado hajaanza kulipa": { en: "Has not started paying", fr: "Paiement non commencé", ru: "Ещё не начал платить", zh: "尚未开始付款", it: "Non ha ancora iniziato a pagare" },
  "Amelipa mwezi": { en: "Paid month", fr: "Mois payé", ru: "Оплачен месяц", zh: "已付月份", it: "Mese pagato" },
  "Historia ya malipo": { en: "Payment history", fr: "Historique des paiements", ru: "История платежей", zh: "付款记录", it: "Cronologia pagamenti" },
  "miamala": { en: "transactions", fr: "transactions", ru: "транзакций", zh: "笔交易", it: "transazioni" },
  "Hakuna malipo yaliyorekodiwa.": { en: "No payments recorded.", fr: "Aucun paiement enregistré.", ru: "Платежи не зарегистрированы.", zh: "未记录付款。", it: "Nessun pagamento registrato." },
  "Mkataba utaanza": { en: "Lease starts", fr: "Le bail commence", ru: "Аренда начинается", zh: "租约开始", it: "Il contratto inizierà" },
  "Miezi iliyolipwa": { en: "Paid months", fr: "Mois payés", ru: "Оплаченные месяцы", zh: "已付月数", it: "Mesi pagati" },
  "Asilimia imelipwa": { en: "Paid", fr: "Payé", ru: "Оплачено", zh: "已付", it: "Pagato" },
  "Imelipwa mwezi huu": { en: "Paid this month", fr: "Payé ce mois", ru: "Оплачено за месяц", zh: "本月已付", it: "Pagato questo mese" },
  "Malipo ya sehemu": { en: "Partial payment", fr: "Paiement partiel", ru: "Частичный платеж", zh: "部分付款", it: "Pagamento parziale" },
  "malipo ya sehemu": { en: "partial payments", fr: "paiements partiels", ru: "частичные платежи", zh: "部分付款", it: "pagamenti parziali" },
  "Hajalipa mwezi huu": { en: "Not fully paid", fr: "Paiement incomplet", ru: "Оплачено не полностью", zh: "尚未付清", it: "Non pagato interamente" },
  "Jumla iliyolipwa mwezi huu": { en: "Total paid this month", fr: "Total payé ce mois", ru: "Всего оплачено за месяц", zh: "本月已付总额", it: "Totale pagato questo mese" },
  "Chagua mwezi": { en: "Select month", fr: "Choisir un mois", ru: "Выберите месяц", zh: "选择月份", it: "Seleziona mese" },
  "JUMLA INAYOTARAJIWA": { en: "EXPECTED TOTAL", fr: "TOTAL ATTENDU", ru: "ОЖИДАЕМАЯ СУММА", zh: "预计总额", it: "TOTALE PREVISTO" },
  "JUMLA INAYODAIWA": { en: "TOTAL AMOUNT DUE", fr: "MONTANT TOTAL DÛ", ru: "ОБЩАЯ СУММА К ОПЛАТЕ", zh: "应付总额", it: "TOTALE DOVUTO" },
  "JUMLA ILIYOLIPWA": { en: "TOTAL COLLECTED", fr: "TOTAL ENCAISSÉ", ru: "ВСЕГО ПОЛУЧЕНО", zh: "已收总额", it: "TOTALE RISCOSSO" },
  "Hali ya malipo kwa mwezi": { en: "Monthly payment status", fr: "État des paiements du mois", ru: "Статус платежей за месяц", zh: "月度付款状态", it: "Stato pagamenti mensili" },
  "Kodi inayotarajiwa": { en: "Expected rent", fr: "Loyer attendu", ru: "Ожидаемая аренда", zh: "应付租金", it: "Affitto previsto" },
  "Kiasi kilicholipwa": { en: "Amount paid", fr: "Montant payé", ru: "Оплаченная сумма", zh: "已付金额", it: "Importo pagato" },
  "Deni la mwezi linalobaki": { en: "Monthly outstanding balance", fr: "Solde mensuel restant dû", ru: "Остаток задолженности за месяц", zh: "本月剩余欠款", it: "Saldo mensile residuo" },
  "imelipwa kwa kipindi chote": { en: "of the lease total paid", fr: "du bail payé", ru: "срока аренды оплачено", zh: "租期总额已付", it: "del totale del contratto pagato" },
  "Hakuna wapangaji waliokuwa kwenye mkataba katika mwezi huu.": { en: "No tenants had an active lease during this month.", fr: "Aucun locataire n’avait de bail en cours ce mois-ci.", ru: "В этом месяце не было арендаторов с действующей арендой.", zh: "本月没有租约有效的租户。", it: "Nessun inquilino aveva un contratto attivo in questo mese." },
  "Hakuna malipo yaliyorekodiwa kwa mwezi huu.": { en: "No payments were recorded for this month.", fr: "Aucun paiement n’a été enregistré ce mois-ci.", ru: "За этот месяц платежи не зарегистрированы.", zh: "本月未记录付款。", it: "Nessun pagamento registrato per questo mese." },
  "Orodha ya shughuli za mwezi uliochaguliwa": { en: "Transactions for the selected month", fr: "Transactions du mois sélectionné", ru: "Операции за выбранный месяц", zh: "所选月份的交易", it: "Transazioni del mese selezionato" },
};

const UiPreferencesContext = createContext<{
  locale: AppLocale;
  theme: Theme;
  setLocale: (locale: AppLocale) => void;
  toggleTheme: () => void;
  t: (key: TranslationKey) => string;
} | null>(null);

export function Providers({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>("sw");
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const storedLocale = window.localStorage.getItem("mpangajilink-locale");
    const storedTheme = window.localStorage.getItem("mpangajilink-theme");
    if (isAppLocale(storedLocale)) setLocaleState(storedLocale);
    if (storedTheme === "dark" || storedTheme === "light") setTheme(storedTheme);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [locale, theme]);

  const setLocale = useCallback((nextLocale: AppLocale) => {
    window.localStorage.setItem("mpangajilink-locale", nextLocale);
    setLocaleState(nextLocale);
  }, []);
  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === "light" ? "dark" : "light";
      window.localStorage.setItem("mpangajilink-theme", next);
      return next;
    });
  }, []);
  const t = useCallback((key: TranslationKey) => translations[key]?.[locale] ?? key, [locale]);
  const value = useMemo(() => ({ locale, theme, setLocale, toggleTheme, t }), [locale, theme, setLocale, toggleTheme, t]);

  return (
    <SessionProvider>
      <UiPreferencesContext.Provider value={value}>{children}</UiPreferencesContext.Provider>
    </SessionProvider>
  );
}

function isAppLocale(value: string | null): value is AppLocale {
  return value === "sw" || value === "en" || value === "fr" || value === "ru" || value === "zh" || value === "it";
}

export function useUiPreferences() {
  const preferences = useContext(UiPreferencesContext);
  if (!preferences) throw new Error("useUiPreferences must be used within Providers.");
  return preferences;
}
