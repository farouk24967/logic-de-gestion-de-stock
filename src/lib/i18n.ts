"use client"

import { useEffect } from "react"
import { create } from "zustand"

export type Lang = "fr" | "ar"

const KEY = "app_lang"

// Le français sert de clé : t("Produits") renvoie « المنتجات » en arabe.
// Un texte absent du dictionnaire reste en français.
const AR: Record<string, string> = {
  // Navigation
  "Vue d'ensemble": "نظرة عامة", "Tableau de Bord": "لوحة التحكم", "Assistant IA": "المساعد الذكي",
  "Scan": "مسح الباركود", "Analyses": "التحليلات", "Base de données": "قاعدة البيانات",
  "Catalogue": "الكتالوج", "Produits": "المنتجات", "Catégories": "الفئات", "Stock": "المخزون",
  "Pharmacie": "الصيدلية", "Stock Médicaments": "مخزون الأدوية", "Historique Ventes": "سجل المبيعات",
  "Ventes & Marketing": "المبيعات والتسويق", "Point de Vente": "نقطة البيع", "Coupons": "القسائم",
  "Finances": "المالية", "Dépenses": "المصاريف", "CRM": "العملاء", "Clients": "الزبائن",
  "Fournisseurs": "الموردون", "Employés": "الموظفون", "Paramètres": "الإعدادات",
  "Restaurant": "المطعم", "Menu / Carte": "قائمة الطعام", "Tables": "الطاولات",
  "E-commerce": "التجارة الإلكترونية", "Canaux de vente": "قنوات البيع",
  "Logistique": "اللوجستيك", "Entrepôts": "المستودعات", "Industriel": "الصناعة", "Production": "الإنتاج",
  "Équipe": "الفريق", "Administration": "الإدارة",
  // Connexion
  "Logiciel de gestion de stock": "برنامج إدارة المخزون", "Nom d'utilisateur": "اسم المستخدم",
  "Mot de passe": "كلمة المرور", "Entrez votre nom": "أدخل اسم المستخدم",
  "Entrez votre mot de passe": "أدخل كلمة المرور", "Se connecter": "تسجيل الدخول",
  "Connexion...": "جارٍ الاتصال...", "Veuillez remplir tous les champs": "يرجى ملء جميع الحقول",
  "Accès réservé. Vos identifiants vous ont été fournis.": "الدخول مخصص للمشتركين. تم تزويدكم ببيانات الدخول.",
  "Nom d'utilisateur ou mot de passe incorrect": "اسم المستخدم أو كلمة المرور غير صحيحة",
  "Déconnexion": "تسجيل الخروج",
  // Alertes
  "Alertes stock": "تنبيهات المخزون", "Lots expirés": "دفعات منتهية الصلاحية",
  "Expirent bientôt (90 jours)": "تنتهي قريبًا (90 يومًا)", "Rupture de stock": "نفاد المخزون",
  "Sous le seuil d'alerte": "أقل من حد التنبيه", "Aucune alerte, tout est en ordre.": "لا توجد تنبيهات، كل شيء على ما يرام.",
  "Voir le stock": "عرض المخزون", "Lot": "الدفعة", "Quantité": "الكمية", "Expiration": "الانتهاء",
  "Expiré": "منتهي", "jours": "أيام",
  // Export / facture
  "Exporter Excel": "تصدير إلى Excel", "Facture A4": "فاتورة A4", "Facture": "فاتورة",
  "Date": "التاريخ", "Désignation": "البيان", "Qté": "الكمية", "Prix unitaire": "سعر الوحدة",
  "Montant": "المبلغ", "Sous-total": "المجموع الفرعي", "Réduction": "التخفيض", "Total": "المجموع",
  "Mode de paiement": "طريقة الدفع", "Espèces": "نقدًا", "Carte": "بطاقة", "Mobile": "هاتف",
  "Merci pour votre confiance.": "شكرًا لثقتكم.",
  // Équipe / admin
  "Mon équipe": "فريقي", "Ajouter un utilisateur": "إضافة مستخدم", "Rôle": "الدور",
  "Vendeur": "بائع", "Gérant": "مسير", "Propriétaire": "المالك", "Créer": "إنشاء",
  "Supprimer": "حذف", "Licence": "الاشتراك", "Actif": "نشط", "Suspendu": "موقوف",
  "Expire le": "ينتهي في", "Enregistrer": "حفظ", "Nouveau mot de passe": "كلمة مرور جديدة",
  "Langue": "اللغة", "Stockage": "التخزين", "Actualiser": "تحديث", "sur": "من", "Restant": "المتبقي",
  "Activer": "تفعيل", "Désactiver": "إيقاف", "Plus tard": "لاحقًا", "Inventaire": "الجرد", "Notifications": "الإشعارات",
  "Ventes": "المبيعات", "Ventes pharmacie": "مبيعات الصيدلية", "Règles de réapprovisionnement": "قواعد إعادة التموين",
  "Expéditions": "الشحنات", "Lots / séries": "الدفعات / الأرقام التسلسلية", "Nomenclatures": "قوائم المواد",
}

type LangState = { lang: Lang; setLang: (l: Lang) => void }

export const useLang = create<LangState>((set) => ({
  lang: "fr",
  setLang: (lang) => {
    try { localStorage.setItem(KEY, lang) } catch {}
    set({ lang })
  },
}))

/** À appeler une fois dans un composant racine : lit la langue enregistrée et applique le sens d'écriture. */
export function useInitLang() {
  const lang = useLang((s) => s.lang)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY)
      if (saved === "ar" || saved === "fr") useLang.setState({ lang: saved })
    } catch {}
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"
  }, [lang])
}

/** Traduction : t("Produits") */
export function useT() {
  const lang = useLang((s) => s.lang)
  return (fr: string) => (lang === "ar" ? AR[fr] ?? fr : fr)
}
