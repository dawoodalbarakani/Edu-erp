'use client';

import * as React from 'react';
import { ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { filterByBranch, formatCurrency, formatNumber } from '@/lib/erp/domain';
import type { InventoryItem, LibraryBook, MaintenanceTicket, PurchaseOrder, TransportRoute } from '@/lib/erp/types';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';
import { HousingAndLibraryTab } from '@/modules/smart-school/campus-smart-tabs';

export function OperationsView() {
  const {
    language, t, organization, branches, library, transport, inventory, purchaseOrders, tickets, selectedBranchId,
    addLibraryBook, updateLibraryBook, deleteLibraryBook, toggleBookBorrow,
    addTransportRoute, updateTransportRoute, deleteTransportRoute,
    addInventoryItem, updateInventoryItem, deleteInventoryItem,
    addPurchaseOrder, approvePurchaseOrder, deletePurchaseOrder,
    addTicket, resolveTicket, deleteTicket, openObjectInspector,
  } = useErp();
  const { confirmOperation } = useOperationConfirm();

  const scopedLibrary = React.useMemo(() => filterByBranch(library, selectedBranchId), [library, selectedBranchId]);
  const scopedTransport = React.useMemo(() => filterByBranch(transport, selectedBranchId), [selectedBranchId, transport]);
  const scopedInventory = React.useMemo(() => filterByBranch(inventory, selectedBranchId), [inventory, selectedBranchId]);
  const scopedPos = React.useMemo(() => filterByBranch(purchaseOrders, selectedBranchId), [purchaseOrders, selectedBranchId]);
  const scopedTickets = React.useMemo(() => filterByBranch(tickets, selectedBranchId), [selectedBranchId, tickets]);
  const defaultBranch = selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId;

  // Dialog states
  const [bookOpen, setBookOpen] = React.useState(false);
  const [editingBook, setEditingBook] = React.useState<LibraryBook | null>(null);
  const [bookForm, setBookForm] = React.useState({ isbn: '', titleAr: '', titleEn: '', authorAr: '', authorEn: '', category: 'STEM', branchId: defaultBranch, copiesTotal: '10', shelf: 'A-01' });

  const [routeOpen, setRouteOpen] = React.useState(false);
  const [editingRoute, setEditingRoute] = React.useState<TransportRoute | null>(null);
  const [routeForm, setRouteForm] = React.useState({ code: '', nameAr: '', nameEn: '', branchId: defaultBranch, driverAr: '', driverEn: '', plateNo: '', capacity: '30', assigned: '0', morningDeparture: '06:30', status: 'active' as TransportRoute['status'] });

  const [invOpen, setInvOpen] = React.useState(false);
  const [editingInv, setEditingInv] = React.useState<InventoryItem | null>(null);
  const [invForm, setInvForm] = React.useState({ sku: '', nameAr: '', nameEn: '', category: 'Supplies', branchId: defaultBranch, quantity: '10', reorderLevel: '5', unitCost: '100', unit: 'Unit' });

  const [poOpen, setPoOpen] = React.useState(false);
  const [poForm, setPoForm] = React.useState({ vendorAr: '', vendorEn: '', branchId: defaultBranch, category: 'Supplies', amount: '5000', requestedDate: new Date().toISOString().slice(0, 10), status: 'pending' as PurchaseOrder['status'] });

  const [tkOpen, setTkOpen] = React.useState(false);
  const [tkForm, setTkForm] = React.useState({ titleAr: '', titleEn: '', location: '', branchId: defaultBranch, priority: 'medium' as MaintenanceTicket['priority'], reportedDate: new Date().toISOString().slice(0, 10), status: 'open' as MaintenanceTicket['status'] });

  const [confirmDelete, setConfirmDelete] = React.useState<{ type: 'book' | 'route' | 'inv' | 'po' | 'tk'; id: string; label: string } | null>(null);

  const poStatusLabel = (s: PurchaseOrder['status']) => language === 'ar' ? (s === 'approved' ? 'معتمد' : s === 'received' ? 'مستلم' : s === 'pending' ? 'بانتظار الاعتماد' : 'مسودة') : s;
  const tkStatusLabel = (s: MaintenanceTicket['status']) => language === 'ar' ? (s === 'resolved' ? 'مغلق' : s === 'in_progress' ? 'قيد المعالجة' : 'مفتوح') : s.replace('_', ' ');
  const routeStatusLabel = (s: TransportRoute['status']) => language === 'ar' ? (s === 'active' ? 'نشط' : 'صيانة') : s;

  const submitBook = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Math.max(0, Number(bookForm.copiesTotal) || 0);
    const payload = { ...bookForm };
    confirmOperation({
      title: editingBook ? (language === 'ar' ? 'تأكيد تعديل الكتاب' : 'Confirm Book Update') : (language === 'ar' ? 'تأكيد إضافة كتاب' : 'Confirm Add Book'),
      description: language === 'ar' ? `${editingBook ? 'حفظ تعديلات' : 'إضافة'} الكتاب "${payload.titleAr}"؟` : `${editingBook ? 'Save changes to' : 'Add'} book "${payload.titleEn}"?`,
      confirmLabel: t.save,
      destructive: false,
      onConfirm: async () => {
        if (editingBook) await updateLibraryBook(editingBook.id, { ...payload, copiesTotal: total, copiesAvailable: Math.min(editingBook.copiesAvailable, total) });
        else await addLibraryBook({ ...payload, copiesTotal: total, copiesAvailable: total });
        setBookOpen(false);
      },
    });
  };
  const submitRoute = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...routeForm, capacity: Math.max(1, Number(routeForm.capacity) || 30), assigned: Math.max(0, Number(routeForm.assigned) || 0) };
    confirmOperation({
      title: editingRoute ? (language === 'ar' ? 'تأكيد تعديل مسار النقل' : 'Confirm Route Update') : (language === 'ar' ? 'تأكيد إضافة مسار نقل' : 'Confirm Add Route'),
      description: language === 'ar' ? `${editingRoute ? 'حفظ تعديلات' : 'إضافة'} المسار "${payload.nameAr}" (${payload.code})؟` : `${editingRoute ? 'Save changes to' : 'Add'} route "${payload.nameEn}" (${payload.code})?`,
      confirmLabel: t.save,
      destructive: false,
      onConfirm: async () => {
        if (editingRoute) await updateTransportRoute(editingRoute.id, payload);
        else await addTransportRoute(payload);
        setRouteOpen(false);
      },
    });
  };
  const submitInv = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...invForm, quantity: Math.max(0, Number(invForm.quantity) || 0), reorderLevel: Math.max(0, Number(invForm.reorderLevel) || 0), unitCost: Math.max(0, Number(invForm.unitCost) || 0) };
    confirmOperation({
      title: editingInv ? (language === 'ar' ? 'تأكيد تعديل صنف المخزون' : 'Confirm Inventory Update') : (language === 'ar' ? 'تأكيد إضافة صنف للمخزون' : 'Confirm Add Inventory Item'),
      description: language === 'ar' ? `${editingInv ? 'حفظ تعديلات' : 'إضافة'} الصنف "${payload.nameAr}" (${payload.sku})؟` : `${editingInv ? 'Save changes to' : 'Add'} item "${payload.nameEn}" (${payload.sku})?`,
      confirmLabel: t.save,
      destructive: false,
      onConfirm: async () => {
        if (editingInv) await updateInventoryItem(editingInv.id, payload);
        else await addInventoryItem(payload);
        setInvOpen(false);
      },
    });
  };
  const submitPo = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.max(1, Number(poForm.amount) || 1);
    const payload = { ...poForm, amount };
    confirmOperation({
      title: language === 'ar' ? 'تأكيد إنشاء أمر شراء' : 'Confirm Purchase Order',
      description: language === 'ar' ? `إنشاء أمر شراء للمورد "${payload.vendorAr}" بمبلغ ${formatCurrency(amount, organization.currency, language)}؟` : `Create purchase order for "${payload.vendorEn}" totaling ${formatCurrency(amount, organization.currency, language)}?`,
      confirmLabel: t.create,
      destructive: false,
      onConfirm: async () => {
        await addPurchaseOrder(payload);
        setPoOpen(false);
      },
    });
  };
  const submitTk = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...tkForm };
    confirmOperation({
      title: language === 'ar' ? 'تأكيد فتح بلاغ صيانة' : 'Confirm Maintenance Ticket',
      description: language === 'ar' ? `فتح بلاغ صيانة جديد بعنوان "${payload.titleAr}"؟` : `Log maintenance ticket "${payload.titleEn}"?`,
      confirmLabel: t.create,
      destructive: false,
      onConfirm: async () => {
        await addTicket(payload);
        setTkOpen(false);
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.operations.title} subtitle={t.operations.subtitle} />
      <Tabs defaultValue="library">
        <TabsList>
          <TabsTrigger value="library">{t.operations.tabLibrary}</TabsTrigger>
          <TabsTrigger value="transport">{t.operations.tabTransport}</TabsTrigger>
          <TabsTrigger value="inventory">{t.operations.tabInventory}</TabsTrigger>
          <TabsTrigger value="procurement">{t.operations.tabProcurement}</TabsTrigger>
          <TabsTrigger value="facilities">{t.operations.tabFacilities}</TabsTrigger>
          <TabsTrigger value="housing">{language === 'ar' ? 'السكن واشتراكات المكتبة' : 'Housing & Library Subscriptions'}</TabsTrigger>
        </TabsList>

        <TabsContent value="library" className="space-y-3">
          <div className="flex justify-end"><Button size="sm" onClick={() => { setEditingBook(null); setBookForm({ isbn: '', titleAr: '', titleEn: '', authorAr: '', authorEn: '', category: 'STEM', branchId: defaultBranch, copiesTotal: '10', shelf: 'A-01' }); setBookOpen(true); }}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'إضافة كتاب' : 'Add Book'}</span></Button></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[700px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الكتاب' : 'Book Title'}</th><th className="px-4 py-2.5 text-start font-medium">ISBN</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الرف' : 'Shelf'}</th><th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'المتوفر' : 'Available'}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead><tbody className="divide-y divide-border">{scopedLibrary.map((book) => (<tr key={book.id}><td className="px-4 py-3"><div className="font-medium">{language === 'ar' ? book.titleAr : book.titleEn}</div><div className="text-xs text-muted-foreground">{language === 'ar' ? book.authorAr : book.authorEn}</div></td><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{book.isbn}</td><td dir="ltr" className="px-4 py-3 text-xs text-start">{book.shelf}</td><td className="px-4 py-3 text-end tabular-nums">{formatNumber(book.copiesAvailable, language)} / {formatNumber(book.copiesTotal, language)}</td><td className="px-4 py-3 text-end"><div className="inline-flex items-center gap-1"><Button variant="outline" size="sm" disabled={book.copiesAvailable === 0} onClick={() => void toggleBookBorrow(book.id, -1)}>{t.operations.borrow}</Button><Button variant="ghost" size="sm" disabled={book.copiesAvailable >= book.copiesTotal} onClick={() => void toggleBookBorrow(book.id, 1)}>{t.operations.returnBook}</Button><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingBook(book); setBookForm({ isbn: book.isbn, titleAr: book.titleAr, titleEn: book.titleEn, authorAr: book.authorAr, authorEn: book.authorEn, category: book.category, branchId: book.branchId, copiesTotal: String(book.copiesTotal), shelf: book.shelf }); setBookOpen(true); }} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setConfirmDelete({ type: 'book', id: book.id, label: book.titleEn })} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></div></td></tr>))}</tbody></table></div>
        </TabsContent>

        <TabsContent value="transport" className="space-y-3">
          <div className="flex justify-end"><Button size="sm" onClick={() => { setEditingRoute(null); setRouteForm({ code: '', nameAr: '', nameEn: '', branchId: defaultBranch, driverAr: '', driverEn: '', plateNo: '', capacity: '30', assigned: '0', morningDeparture: '06:30', status: 'active' }); setRouteOpen(true); }}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'إضافة مسار' : 'Add Route'}</span></Button></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[700px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المسار' : 'Route'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'السائق' : 'Driver'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الانطلاق' : 'Departure'}</th><th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'الإشغال' : 'Occupancy'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead><tbody className="divide-y divide-border">{scopedTransport.map((r) => (<tr key={r.id}><td className="px-4 py-3"><div className="font-medium">{language === 'ar' ? r.nameAr : r.nameEn}</div><div dir="ltr" className="text-xs font-mono text-muted-foreground text-start">{r.code} · {r.plateNo}</div></td><td className="px-4 py-3">{language === 'ar' ? r.driverAr : r.driverEn}</td><td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{r.morningDeparture}</td><td className="px-4 py-3 text-end tabular-nums">{formatNumber(r.assigned, language)} / {formatNumber(r.capacity, language)}</td><td className="px-4 py-3"><StatusText tone={r.status === 'active' ? 'success' : 'warning'} label={routeStatusLabel(r.status)} /></td><td className="px-4 py-3 text-end"><div className="inline-flex items-center gap-0.5"><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingRoute(r); setRouteForm({ code: r.code, nameAr: r.nameAr, nameEn: r.nameEn, branchId: r.branchId, driverAr: r.driverAr, driverEn: r.driverEn, plateNo: r.plateNo, capacity: String(r.capacity), assigned: String(r.assigned), morningDeparture: r.morningDeparture, status: r.status }); setRouteOpen(true); }} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setConfirmDelete({ type: 'route', id: r.id, label: r.code })} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></div></td></tr>))}</tbody></table></div>
        </TabsContent>

        <TabsContent value="inventory" className="space-y-3">
          <div className="flex justify-end"><Button size="sm" onClick={() => { setEditingInv(null); setInvForm({ sku: '', nameAr: '', nameEn: '', category: 'Supplies', branchId: defaultBranch, quantity: '10', reorderLevel: '5', unitCost: '100', unit: 'Unit' }); setInvOpen(true); }}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'إضافة صنف' : 'Add Inventory Item'}</span></Button></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[680px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">SKU</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الصنف' : 'Item'}</th><th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'الكمية' : 'Qty'}</th><th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'التكلفة' : 'Unit Cost'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead><tbody className="divide-y divide-border">{scopedInventory.map((item) => { const isLow = item.quantity < item.reorderLevel; return (<tr key={item.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{item.sku}</td><td className="px-4 py-3 font-medium">{language === 'ar' ? item.nameAr : item.nameEn}</td><td className="px-4 py-3 text-end tabular-nums">{formatNumber(item.quantity, language)}</td><td className="px-4 py-3 text-end tabular-nums">{formatCurrency(item.unitCost, organization.currency, language)}</td><td className="px-4 py-3"><StatusText tone={isLow ? 'warning' : 'success'} label={isLow ? t.operations.lowStock : (language === 'ar' ? 'متوفر' : 'In Stock')} /></td><td className="px-4 py-3 text-end"><div className="inline-flex items-center gap-0.5"><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingInv(item); setInvForm({ sku: item.sku, nameAr: item.nameAr, nameEn: item.nameEn, category: item.category, branchId: item.branchId, quantity: String(item.quantity), reorderLevel: String(item.reorderLevel), unitCost: String(item.unitCost), unit: item.unit }); setInvOpen(true); }} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setConfirmDelete({ type: 'inv', id: item.id, label: item.sku })} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></div></td></tr>); })}</tbody></table></div>
        </TabsContent>

        <TabsContent value="procurement" className="space-y-3">
          <div className="flex justify-end"><Button size="sm" onClick={() => { setPoForm({ vendorAr: '', vendorEn: '', branchId: defaultBranch, category: 'Supplies', amount: '5000', requestedDate: new Date().toISOString().slice(0, 10), status: 'pending' }); setPoOpen(true); }}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'أمر شراء جديد' : 'New Purchase Order'}</span></Button></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[700px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">PO</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المورد' : 'Vendor'}</th><th className="px-4 py-2.5 text-end font-medium">{t.amount}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead><tbody className="divide-y divide-border">{scopedPos.map((po) => (<tr key={po.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{po.poNo}</td><td className="px-4 py-3 font-medium">{language === 'ar' ? po.vendorAr : po.vendorEn}</td><td className="px-4 py-3 text-end tabular-nums">{formatCurrency(po.amount, organization.currency, language)}</td><td className="px-4 py-3"><StatusText tone={po.status === 'approved' || po.status === 'received' ? 'success' : po.status === 'pending' ? 'warning' : 'neutral'} label={poStatusLabel(po.status)} /></td><td className="px-4 py-3 text-end"><div className="inline-flex items-center gap-1"><Button variant="ghost" size="sm" onClick={() => openObjectInspector('po', po.id)}><span>{language === 'ar' ? 'معاينة' : 'Object View'}</span><ArrowUpRight className="h-3.5 w-3.5" /></Button>{po.status === 'pending' || po.status === 'draft' ? <Button variant="outline" size="sm" onClick={() => confirmOperation({ title: language === 'ar' ? 'تأكيد اعتماد أمر الشراء' : 'Confirm PO Approval', description: language === 'ar' ? `اعتماد أمر الشراء ${po.poNo} بمبلغ ${formatCurrency(po.amount, organization.currency, language)}؟` : `Approve purchase order ${po.poNo} for ${formatCurrency(po.amount, organization.currency, language)}?`, confirmLabel: t.operations.approvePo, destructive: false, onConfirm: async () => { await approvePurchaseOrder(po.id); } })}>{t.operations.approvePo}</Button> : null}<Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setConfirmDelete({ type: 'po', id: po.id, label: po.poNo })} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></div></td></tr>))}</tbody></table></div>
        </TabsContent>

        <TabsContent value="facilities" className="space-y-3">
          <div className="flex justify-end"><Button size="sm" onClick={() => { setTkForm({ titleAr: '', titleEn: '', location: '', branchId: defaultBranch, priority: 'medium', reportedDate: new Date().toISOString().slice(0, 10), status: 'open' }); setTkOpen(true); }}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'فتح بلاغ صيانة' : 'Log Ticket'}</span></Button></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[700px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">#</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'البلاغ' : 'Ticket'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الموقع' : 'Location'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead><tbody className="divide-y divide-border">{scopedTickets.map((tk) => (<tr key={tk.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{tk.ticketNo}</td><td className="px-4 py-3 font-medium">{language === 'ar' ? tk.titleAr : tk.titleEn}</td><td dir="ltr" className="px-4 py-3 text-xs text-muted-foreground text-start">{tk.location}</td><td className="px-4 py-3"><StatusText tone={tk.status === 'resolved' ? 'success' : tk.priority === 'high' ? 'danger' : 'warning'} label={tkStatusLabel(tk.status)} /></td><td className="px-4 py-3 text-end"><div className="inline-flex items-center gap-1">{tk.status !== 'resolved' ? <Button variant="outline" size="sm" onClick={() => confirmOperation({ title: language === 'ar' ? 'تأكيد إغلاق البلاغ' : 'Confirm Ticket Resolution', description: language === 'ar' ? `إغلاق بلاغ الصيانة ${tk.ticketNo}؟` : `Mark maintenance ticket ${tk.ticketNo} as resolved?`, confirmLabel: t.operations.resolveTicket, destructive: false, onConfirm: async () => { await resolveTicket(tk.id); } })}>{t.operations.resolveTicket}</Button> : null}<Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setConfirmDelete({ type: 'tk', id: tk.id, label: tk.ticketNo })} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></div></td></tr>))}</tbody></table></div>
        </TabsContent>

        <TabsContent value="housing">
          <HousingAndLibraryTab />
        </TabsContent>
      </Tabs>

      <Dialog open={bookOpen} onOpenChange={setBookOpen}><DialogContent title={editingBook ? t.edit : (language === 'ar' ? 'إضافة كتاب للمكتبة' : 'Add Library Book')}><form onSubmit={(e) => void submitBook(e)} className="space-y-4"><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><Label>ISBN</Label><Input dir="ltr" value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'الرف' : 'Shelf'}</Label><Input dir="ltr" value={bookForm.shelf} onChange={(e) => setBookForm({ ...bookForm, shelf: e.target.value })} required /></div><div><Label>{t.students.nameAr}</Label><Input value={bookForm.titleAr} onChange={(e) => setBookForm({ ...bookForm, titleAr: e.target.value })} required /></div><div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={bookForm.titleEn} onChange={(e) => setBookForm({ ...bookForm, titleEn: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'المؤلف (AR)' : 'Author (AR)'}</Label><Input value={bookForm.authorAr} onChange={(e) => setBookForm({ ...bookForm, authorAr: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'المؤلف (EN)' : 'Author (EN)'}</Label><Input dir="ltr" value={bookForm.authorEn} onChange={(e) => setBookForm({ ...bookForm, authorEn: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'إجمالي النسخ' : 'Total Copies'}</Label><Input dir="ltr" type="number" min={1} value={bookForm.copiesTotal} onChange={(e) => setBookForm({ ...bookForm, copiesTotal: e.target.value })} required /></div><div><Label>{t.branch}</Label><NativeSelect value={bookForm.branchId} onChange={(e) => setBookForm({ ...bookForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div></div><div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={() => setBookOpen(false)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></div></form></DialogContent></Dialog>

      <Dialog open={routeOpen} onOpenChange={setRouteOpen}><DialogContent title={editingRoute ? t.edit : (language === 'ar' ? 'إضافة مسار نقل' : 'Add Transport Route')}><form onSubmit={(e) => void submitRoute(e)} className="space-y-4"><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><Label>{language === 'ar' ? 'الرمز' : 'Code'}</Label><Input dir="ltr" value={routeForm.code} onChange={(e) => setRouteForm({ ...routeForm, code: e.target.value.toUpperCase() })} required /></div><div><Label>{language === 'ar' ? 'اللوحة' : 'Plate'}</Label><Input dir="ltr" value={routeForm.plateNo} onChange={(e) => setRouteForm({ ...routeForm, plateNo: e.target.value })} required /></div><div><Label>{t.students.nameAr}</Label><Input value={routeForm.nameAr} onChange={(e) => setRouteForm({ ...routeForm, nameAr: e.target.value })} required /></div><div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={routeForm.nameEn} onChange={(e) => setRouteForm({ ...routeForm, nameEn: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'السائق (AR)' : 'Driver (AR)'}</Label><Input value={routeForm.driverAr} onChange={(e) => setRouteForm({ ...routeForm, driverAr: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'السائق (EN)' : 'Driver (EN)'}</Label><Input dir="ltr" value={routeForm.driverEn} onChange={(e) => setRouteForm({ ...routeForm, driverEn: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'السعة' : 'Capacity'}</Label><Input dir="ltr" type="number" min={1} value={routeForm.capacity} onChange={(e) => setRouteForm({ ...routeForm, capacity: e.target.value })} required /></div><div><Label>{t.status}</Label><NativeSelect value={routeForm.status} onChange={(e) => setRouteForm({ ...routeForm, status: e.target.value as TransportRoute['status'] })}><option value="active">{routeStatusLabel('active')}</option><option value="maintenance">{routeStatusLabel('maintenance')}</option></NativeSelect></div></div><div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={() => setRouteOpen(false)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></div></form></DialogContent></Dialog>

      <Dialog open={invOpen} onOpenChange={setInvOpen}><DialogContent title={editingInv ? t.edit : (language === 'ar' ? 'إضافة صنف مخزون' : 'Add Inventory Item')}><form onSubmit={(e) => void submitInv(e)} className="space-y-4"><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><Label>SKU</Label><Input dir="ltr" value={invForm.sku} onChange={(e) => setInvForm({ ...invForm, sku: e.target.value.toUpperCase() })} required /></div><div><Label>{t.branch}</Label><NativeSelect value={invForm.branchId} onChange={(e) => setInvForm({ ...invForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div><div><Label>{t.students.nameAr}</Label><Input value={invForm.nameAr} onChange={(e) => setInvForm({ ...invForm, nameAr: e.target.value })} required /></div><div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={invForm.nameEn} onChange={(e) => setInvForm({ ...invForm, nameEn: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'الكمية' : 'Quantity'}</Label><Input dir="ltr" type="number" min={0} value={invForm.quantity} onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'حد إعادة الطلب' : 'Reorder Level'}</Label><Input dir="ltr" type="number" min={0} value={invForm.reorderLevel} onChange={(e) => setInvForm({ ...invForm, reorderLevel: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'تكلفة الوحدة' : 'Unit Cost'}</Label><Input dir="ltr" type="number" min={0} value={invForm.unitCost} onChange={(e) => setInvForm({ ...invForm, unitCost: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'الوحدة' : 'Unit'}</Label><Input dir="ltr" value={invForm.unit} onChange={(e) => setInvForm({ ...invForm, unit: e.target.value })} required /></div></div><div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={() => setInvOpen(false)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></div></form></DialogContent></Dialog>

      <Dialog open={poOpen} onOpenChange={setPoOpen}><DialogContent title={language === 'ar' ? 'إنشاء أمر شراء جديد' : 'New Purchase Order'}><form onSubmit={(e) => void submitPo(e)} className="space-y-4"><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><Label>{t.branch}</Label><NativeSelect value={poForm.branchId} onChange={(e) => setPoForm({ ...poForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div><div><Label>{t.amount}</Label><Input dir="ltr" type="number" min={1} value={poForm.amount} onChange={(e) => setPoForm({ ...poForm, amount: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'المورد (AR)' : 'Vendor (AR)'}</Label><Input value={poForm.vendorAr} onChange={(e) => setPoForm({ ...poForm, vendorAr: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'المورد (EN)' : 'Vendor (EN)'}</Label><Input dir="ltr" value={poForm.vendorEn} onChange={(e) => setPoForm({ ...poForm, vendorEn: e.target.value })} required /></div><div><Label>{language === 'ar' ? 'الفئة' : 'Category'}</Label><Input value={poForm.category} onChange={(e) => setPoForm({ ...poForm, category: e.target.value })} required /></div><div><Label>{t.date}</Label><Input dir="ltr" type="date" value={poForm.requestedDate} onChange={(e) => setPoForm({ ...poForm, requestedDate: e.target.value })} required /></div></div><div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={() => setPoOpen(false)}>{t.cancel}</Button><Button type="submit">{t.create}</Button></div></form></DialogContent></Dialog>

      <Dialog open={tkOpen} onOpenChange={setTkOpen}><DialogContent title={language === 'ar' ? 'تسجيل بلاغ صيانة' : 'Log Maintenance Ticket'}><form onSubmit={(e) => void submitTk(e)} className="space-y-4"><div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><Label>{t.branch}</Label><NativeSelect value={tkForm.branchId} onChange={(e) => setTkForm({ ...tkForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div><div><Label>{language === 'ar' ? 'الأولوية' : 'Priority'}</Label><NativeSelect value={tkForm.priority} onChange={(e) => setTkForm({ ...tkForm, priority: e.target.value as MaintenanceTicket['priority'] })}><option value="low">{language === 'ar' ? 'منخفضة' : 'Low'}</option><option value="medium">{language === 'ar' ? 'متوسطة' : 'Medium'}</option><option value="high">{language === 'ar' ? 'عاجلة' : 'High'}</option></NativeSelect></div><div className="sm:col-span-2"><Label>{language === 'ar' ? 'عنوان البلاغ (AR)' : 'Title (AR)'}</Label><Input value={tkForm.titleAr} onChange={(e) => setTkForm({ ...tkForm, titleAr: e.target.value })} required /></div><div className="sm:col-span-2"><Label>{language === 'ar' ? 'عنوان البلاغ (EN)' : 'Title (EN)'}</Label><Input dir="ltr" value={tkForm.titleEn} onChange={(e) => setTkForm({ ...tkForm, titleEn: e.target.value })} required /></div><div className="sm:col-span-2"><Label>{language === 'ar' ? 'الموقع' : 'Location'}</Label><Input dir="ltr" value={tkForm.location} onChange={(e) => setTkForm({ ...tkForm, location: e.target.value })} placeholder="Riyadh · B-204" required /></div></div><div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={() => setTkOpen(false)}>{t.cancel}</Button><Button type="submit">{t.create}</Button></div></form></DialogContent></Dialog>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
        title={language === 'ar' ? 'تأكيد الحذف' : 'Confirm Deletion'}
        description={confirmDelete ? confirmDelete.label : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => {
          if (!confirmDelete) return;
          if (confirmDelete.type === 'book') return deleteLibraryBook(confirmDelete.id);
          if (confirmDelete.type === 'route') return deleteTransportRoute(confirmDelete.id);
          if (confirmDelete.type === 'inv') return deleteInventoryItem(confirmDelete.id);
          if (confirmDelete.type === 'po') return deletePurchaseOrder(confirmDelete.id);
          return deleteTicket(confirmDelete.id);
        }}
      />
    </div>
  );
}
