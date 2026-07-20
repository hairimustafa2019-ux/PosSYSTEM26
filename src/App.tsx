import React, { useState, useEffect, useRef } from 'react';
import { initialServices } from './lib/data';
import { ServiceItem, CartItem, ClientRecord } from './types';
import { db, clientsRef, servicesRef, ref, push, set, onValue, remove } from './lib/firebase';
import { printerService, ESC_INIT, ESC_ALIGN_CENTER, ESC_ALIGN_LEFT, ESC_BOLD_ON, ESC_BOLD_OFF, ESC_FEED, textToBytes } from './lib/printer';
import { PlusCircle, Trash, Plus, Bluetooth, Printer, MessageSquare, Monitor, FileText, Save, Download, Upload, Edit } from 'lucide-react';

export default function App() {
  const [servicesData, setServicesData] = useState<ServiceItem[]>(initialServices);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [clientsRecord, setClientsRecord] = useState<ClientRecord[]>([]);
  
  // Service filter and add
  const [searchService, setSearchService] = useState('');
  const [newServName, setNewServName] = useState('');
  const [newServPrice, setNewServNamePrice] = useState('');

  // Order Details
  const [clientDate, setClientDate] = useState(new Date().toISOString().split('T')[0]);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Tunai');
  const [paymentStatus, setPaymentStatus] = useState('Bayaran Penuh');
  const [amountPaid, setAmountPaid] = useState('');
  const [addonPJS, setAddonPJS] = useState(false);
  const [addonSurat, setAddonSurat] = useState(false);
  
  // Edit Mode
  const [editIndex, setEditIndex] = useState<number>(-1);
  const orderSectionRef = useRef<HTMLDivElement>(null);

  // Bluetooth Status
  const [btStatus, setBtStatus] = useState<{ status: 'connected' | 'disconnected', name?: string }>({ status: 'disconnected' });

  // Print Mode
  const [printMode, setPrintMode] = useState<'none' | 'a5' | 'thermal'>('none');

  useEffect(() => {
    const unsubscribeClients = onValue(clientsRef, (snapshot) => {
      const records: ClientRecord[] = [];
      snapshot.forEach((childSnapshot) => {
        records.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setClientsRecord(records);
    });

    const unsubscribeServices = onValue(servicesRef, (snapshot) => {
      if (snapshot.exists()) {
        const dbServices: ServiceItem[] = [];
        snapshot.forEach((child) => {
          dbServices.push(child.val());
        });
        setServicesData(dbServices.filter(Boolean));
      } else {
        set(servicesRef, initialServices);
        setServicesData(initialServices);
      }
    });

    return () => {
      unsubscribeClients();
      unsubscribeServices();
    };
  }, []);

  useEffect(() => {
    if (printMode !== 'none') {
      const className = printMode === 'a5' ? 'printing-a5' : 'printing-thermal';
      document.body.classList.add(className);
      window.print();
      const st = setTimeout(() => {
        document.body.classList.remove(className);
        setPrintMode('none');
      }, 1000);
      return () => {
        clearTimeout(st);
        document.body.classList.remove(className);
      };
    }
  }, [printMode]);

  // --- Actions: Services ---
  const addManualService = () => {
    const price = parseFloat(newServPrice);
    if (!newServName || isNaN(price)) {
      alert("Masukkan nama dan harga.");
      return;
    }
    const newData = [{ name: newServName, price }, ...servicesData];
    setServicesData(newData);
    set(servicesRef, newData);
    setNewServName('');
    setNewServNamePrice('');
  };

  const deleteService = (index: number) => {
    if (window.confirm("Padam servis ini?")) {
      const newData = [...servicesData];
      newData.splice(index, 1);
      setServicesData(newData);
      set(servicesRef, newData);
    }
  };

  const updateServicePrice = (index: number, price: string) => {
    const numPrice = parseFloat(price);
    if (!isNaN(numPrice)) {
      const newData = [...servicesData];
      newData[index].price = numPrice;
      setServicesData(newData);
    }
  };
  
  const saveServicesToDb = () => {
    set(servicesRef, servicesData);
  };

  const addToCart = (service: ServiceItem) => {
    setCart([...cart, { ...service, cartId: Math.random().toString(36).substring(7) }]);
  };

  const removeFromCart = (cartId: string) => {
    setCart(cart.filter(item => item.cartId !== cartId));
  };

  // --- Calculations ---
  const calculateTotal = () => {
    let total = cart.reduce((sum, item) => sum + item.price, 0);
    if (addonPJS) total += 0.20;
    if (addonSurat) total += 0.50;
    return total;
  };

  // --- Order Actions ---
  const validateOrder = () => {
    if (!clientName) {
      alert("Masukkan Nama Pelanggan.");
      return false;
    }
    if (cart.length === 0 && editIndex === -1) {
      alert("Pilih servis.");
      return false;
    }
    return true;
  };

  const getOrderData = () => {
    const total = calculateTotal();
    let items = cart.map(i => i.name).join(', ');
    if (addonPJS) items += ", +Fotostet Biasa";
    if (addonSurat) items += ", +Fotostet Warna";
    return {
      date: clientDate,
      name: clientName,
      phone: clientPhone,
      address: clientAddress,
      items: items,
      total: total,
      payment: paymentMethod,
      paymentStatus: paymentStatus,
      amountPaid: paymentStatus === 'Belum Bayar' ? 0 : (paymentStatus === 'Bayaran Penuh' ? total : (parseFloat(amountPaid) || 0))
    };
  };

  const resetForm = () => {
    setCart([]);
    setClientName('');
    setClientPhone('');
    setClientAddress('');
    setPaymentStatus('Bayaran Penuh');
    setAmountPaid('');
    setAddonPJS(false);
    setAddonSurat(false);
    setClientDate(new Date().toISOString().split('T')[0]);
    setEditIndex(-1);
  };

  const saveToClientList = () => {
    if (!validateOrder()) return;
    const data = getOrderData();
    if (editIndex >= 0) {
      const recordId = clientsRecord[editIndex].id;
      set(ref(db, 'clients/' + recordId), data)
        .then(() => {
          alert("Data berjaya dikemaskini online!");
          resetForm();
        })
        .catch((e: Error) => alert("Ralat: " + e.message));
    } else {
      push(clientsRef, data)
        .then(() => {
          alert("Data berjaya disimpan online!");
          resetForm();
        })
        .catch((e: Error) => alert("Gagal simpan: " + e.message));
    }
  };

  const deleteClient = (index: number) => {
    if (window.confirm("Padam rekod ini dari pangkalan data (online)?")) {
      const recordId = clientsRecord[index].id;
      remove(ref(db, 'clients/' + recordId));
    }
  };

  const editClient = (index: number) => {
    setEditIndex(index);
    const r = clientsRecord[index];
    setClientDate(r.date);
    setClientName(r.name);
    setClientPhone(r.phone);
    setClientAddress(r.address);
    setPaymentMethod(r.payment);
    setPaymentStatus(r.paymentStatus || 'Bayaran Penuh');
    setAmountPaid(r.amountPaid != null ? r.amountPaid.toString() : '');
    setCart([]); // Original code clears cart on edit, keep items string technically
    if (orderSectionRef.current) orderSectionRef.current.scrollIntoView({ behavior: 'smooth' });
  };

  // --- External Actions ---
  const connectBt = () => {
    printerService.connect((status, name) => {
      setBtStatus({ status, name });
    });
  };

  const printBluetoothDirect = async () => {
    if (!validateOrder()) return;
    if (!printerService.isConnected()) {
      alert("Sila sambung Bluetooth dahulu.");
      return;
    }
    const data = getOrderData();
    try {
      await printerService.sendData(ESC_INIT);
      await printerService.sendData(ESC_ALIGN_CENTER);
      await printerService.sendData(ESC_BOLD_ON);
      await printerService.sendData(textToBytes("HAIRI MUSTAFA ASSOCIATES"));
      await printerService.sendData(ESC_BOLD_OFF);
      await printerService.sendData(textToBytes("Peguam Syarie & PJS"));
      await printerService.sendData(textToBytes("011-5653 1310"));
      await printerService.sendData(textToBytes("--------------------------------"));
      await printerService.sendData(ESC_ALIGN_LEFT);
      await printerService.sendData(textToBytes("Tarikh: " + data.date));
      await printerService.sendData(textToBytes("Nama: " + data.name));
      await printerService.sendData(textToBytes("--------------------------------"));
      for (const item of cart) {
        await printerService.sendData(textToBytes(`${item.name} RM${item.price.toFixed(2)}`));
      }
      if (addonPJS) await printerService.sendData(textToBytes("Fotostet Biasa RM0.20"));
      if (addonSurat) await printerService.sendData(textToBytes("Fotostet Warna RM0.50"));
      await printerService.sendData(textToBytes("--------------------------------"));
      await printerService.sendData(ESC_BOLD_ON);
      await printerService.sendData(ESC_ALIGN_CENTER);
      await printerService.sendData(textToBytes("JUMLAH: RM " + data.total.toFixed(2)));
      await printerService.sendData(ESC_BOLD_OFF);
      
      await printerService.sendData(ESC_ALIGN_LEFT);
      await printerService.sendData(textToBytes("--------------------------------"));
      if (data.paymentStatus === 'Deposit') {
        const balance = data.total - (data.amountPaid || 0);
        await printerService.sendData(textToBytes(`STATUS : DEPOSIT`));
        await printerService.sendData(textToBytes(`DEPOSIT: RM ${(data.amountPaid || 0).toFixed(2)}`));
        await printerService.sendData(textToBytes(`BAKI   : RM ${balance.toFixed(2)}`));
      } else if (data.paymentStatus === 'Belum Bayar') {
        await printerService.sendData(textToBytes("STATUS : BELUM BAYAR"));
      } else {
        await printerService.sendData(textToBytes("STATUS : BAYARAN PENUH"));
      }
      await printerService.sendData(textToBytes("--------------------------------"));
      await printerService.sendData(ESC_ALIGN_CENTER);
      
      await printerService.sendData(textToBytes("Terima Kasih"));
      await printerService.sendData(ESC_FEED);
    } catch (e: any) {
      alert("Error Printing: " + e.message);
    }
  };

  const sendWhatsApp = () => {
    if (!validateOrder()) return;
    const data = getOrderData();
    const depositDetails = data.paymentStatus === 'Deposit' ? `%0aDeposit: RM ${(data.amountPaid || 0).toFixed(2)}%0aBaki: RM ${(data.total - (data.amountPaid || 0)).toFixed(2)}` : '';
    const statusLine = `%0aStatus: ${data.paymentStatus || 'Bayaran Penuh'}`;
    const msg = `*RESIT LAWFIRMHM*%0aTarikh: ${data.date}%0aNama: ${data.name}%0aTotal: RM ${data.total.toFixed(2)}${statusLine}${depositDetails}`;
    window.open(`https://wa.me/601156531310?text=${msg}`, '_blank');
  };

  const exportToCSV = () => {
    if (!clientsRecord.length) return alert("Tiada data.");
    let csv = "Tarikh,Nama,Tel,Alamat,Servis,Jumlah,Bayaran,Status,Dibayar\n";
    clientsRecord.forEach(r => csv += `${r.date},"${r.name}",${r.phone},"${r.address}","${r.items}",${r.total},${r.payment},${r.paymentStatus || 'Bayaran Penuh'},${r.amountPaid != null ? r.amountPaid : r.total}\n`);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "rekod_firm.csv");
    link.click();
  };

  const importFromCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const rows = text.split("\n");
      for (let i = 1; i < rows.length; i++) {
        const c = rows[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g);
        if (c && c.length >= 6) {
          push(clientsRef, {
            date: c[0], name: c[1].replace(/"/g, ''), phone: c[2],
            address: c[3].replace(/"/g, ''), items: c[4].replace(/"/g, ''),
            total: parseFloat(c[5]) || 0, payment: c[6],
            paymentStatus: c[7] || 'Bayaran Penuh',
            amountPaid: parseFloat(c[8]) || (parseFloat(c[5]) || 0)
          });
        }
      }
      alert("Import Selesai, sedang upload ke online database...");
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const filteredServices = servicesData.filter(s => s.name.toLowerCase().includes(searchService.toLowerCase()));
  const currentTotal = calculateTotal();
  const orderData = getOrderData(); // for print views

  // Calculate current month's revenue
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const currentMonthRevenue = clientsRecord
    .filter(c => c.date && c.date.startsWith(currentMonth))
    .reduce((sum, c) => sum + (c.amountPaid != null ? Number(c.amountPaid) : (c.paymentStatus === 'Belum Bayar' ? 0 : Number(c.total))), 0);

  return (
    <div className="flex flex-col h-screen w-full bg-[#0a0a0a] text-[#e0e0e0] font-sans overflow-hidden">
      {/* Top Navigation Bar */}
      <nav className="flex items-center justify-between px-8 py-4 bg-[#0a0a0a] border-b-2 border-[#d4af37] shadow-lg z-10 shrink-0">
        <div className="flex flex-col">
          <h1 className="text-xl font-bold tracking-widest text-[#d4af37] leading-tight font-[Cinzel]">HAIRI MUSTAFA ASSOCIATES</h1>
          <span className="text-[10px] text-[#888] uppercase tracking-widest">Peguam Syarie & Pesuruhjaya Sumpah</span>
        </div>
        <div className="hidden md:flex gap-6 items-center text-xs font-semibold uppercase tracking-wider">
          <div className="flex items-center gap-2 bg-[#1a1a1a] px-3 py-1.5 rounded border border-[#333]">
            <span className="text-[10px] text-[#888]">Jualan Bulan Ini:</span>
            <span className="text-[11px] font-bold text-green-500 font-mono">RM {currentMonthRevenue.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-2 bg-[#1a1a1a] px-3 py-1.5 rounded border border-[#333]">
            <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_#10b981]"></div>
            <span className="text-[10px]">Online Database</span>
          </div>
        </div>
      </nav>

      {/* Main Workspace Grid */}
      <div className="flex-1 flex flex-col md:grid md:grid-cols-12 gap-4 p-4 overflow-hidden">
        
        {/* Left Panel: Services Grid */}
        <div className="col-span-12 md:col-span-5 flex flex-col gap-3 h-full overflow-hidden">
          <div className="flex justify-between items-center bg-[#151515] p-3 border border-[#333] rounded shadow-inner shrink-0">
            <h2 className="text-xs font-bold text-[#d4af37] tracking-widest uppercase mb-0">Legal Services</h2>
            <div className="relative flex items-center">
              <input type="text" value={searchService} onChange={(e) => setSearchService(e.target.value)} placeholder="Search..." className="bg-[#0a0a0a] border border-[#444] rounded px-3 py-1 text-[10px] w-32 focus:outline-none focus:border-[#d4af37] text-white" />
            </div>
          </div>

          <div className="bg-[#151515] p-2 border border-dashed border-[#d4af37] rounded flex flex-wrap gap-2 items-center shrink-0">
            <input type="text" value={newServName} onChange={(e) => setNewServName(e.target.value)} placeholder="Nama Servis Baru" className="p-1 px-2 text-[10px] bg-[#0a0a0a] border border-[#444] text-white rounded flex-1 min-w-[120px] focus:outline-none focus:border-[#d4af37]" />
            <input type="number" value={newServPrice} onChange={(e) => setNewServNamePrice(e.target.value)} placeholder="RM" className="p-1 px-2 text-[10px] bg-[#0a0a0a] border border-[#444] text-white rounded w-16 focus:outline-none focus:border-[#d4af37]" />
            <button onClick={addManualService} className="bg-[#d4af37] text-black font-bold px-3 py-1 text-[10px] rounded hover:bg-[#ffae00] flex items-center gap-1 transition-colors">
              <PlusCircle size={12} /> Tambah
            </button>
          </div>
          
          {/* Scrollable list */}
          <div className="grid grid-cols-2 gap-2 flex-1 overflow-y-auto pr-1 pb-4">
            {filteredServices.map((s, i) => (
              <div key={i} className="bg-[#1a1a1a] border border-[#333] border-l-2 border-l-[#d4af37] p-3 flex flex-col justify-between group rounded hover:border-[#444] transition-colors">
                <div className="flex justify-between items-start">
                  <h4 className="text-[10px] font-bold uppercase pr-1 text-white truncate" title={s.name}>{s.name}</h4>
                  <button onClick={() => deleteService(servicesData.indexOf(s))} className="text-[#555] hover:text-[#8b0000] opacity-0 group-hover:opacity-100 transition-opacity"><Trash size={12} /></button>
                </div>
                <div className="flex justify-between items-end mt-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[#d4af37] text-[10px] font-mono font-bold">RM</span>
                    <input type="number" value={s.price.toString()} onChange={(e) => updateServicePrice(servicesData.indexOf(s), e.target.value)} onBlur={saveServicesToDb} className="w-[45px] bg-[#0a0a0a] border border-[#444] text-[#d4af37] p-0.5 text-center font-mono font-bold rounded text-[10px] focus:outline-none focus:border-[#d4af37]" />
                  </div>
                  <button onClick={() => addToCart(s)} className="bg-[#d4af37] text-black rounded p-1 hover:bg-yellow-400 transition-colors">
                    <Plus size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Center/Right Panel: Current Order & Forms */}
        <div className="col-span-12 md:col-span-7 flex flex-col md:grid md:grid-rows-2 gap-4 h-full overflow-hidden" ref={orderSectionRef}>
          
          {/* Client Detail & Cart Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto md:overflow-hidden min-h-[400px] md:min-h-0 relative">
            {editIndex !== -1 && <div className="absolute top-0 right-0 z-10 bg-[#ff4500] text-white text-[9px] font-bold px-3 py-1 rounded-bl shadow-md">MOD EDIT DIAKTIFKAN</div>}
            
            {/* Form */}
            <div className="bg-[#151515] p-4 border border-[#333] rounded overflow-y-auto">
              <h3 className="text-xs font-bold text-[#d4af37] mb-3 uppercase flex items-center gap-2 m-0">
                <div className="w-1 h-3 bg-[#d4af37]"></div> Maklumat Pelanggan
              </h3>
              <div className="space-y-2">
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] uppercase text-[#888] font-bold">Tarikh Urusan</label>
                  <input type="date" value={clientDate} onChange={(e) => setClientDate(e.target.value)} className="bg-[#0a0a0a] border border-[#444] rounded px-2 py-1.5 text-xs text-white focus:border-[#d4af37] outline-none transition-colors" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] uppercase text-[#888] font-bold">Nama Penuh</label>
                  <input type="text" value={clientName} onChange={(e) => setClientName(e.target.value)} className="bg-[#0a0a0a] border border-[#444] rounded px-2 py-1.5 text-xs text-white focus:border-[#d4af37] outline-none transition-colors" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] uppercase text-[#888] font-bold">Nombor Telefon</label>
                  <input type="tel" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} className="bg-[#0a0a0a] border border-[#444] rounded px-2 py-1.5 text-xs text-white focus:border-[#d4af37] outline-none transition-colors" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] uppercase text-[#888] font-bold">Alamat</label>
                  <textarea rows={2} value={clientAddress} onChange={(e) => setClientAddress(e.target.value)} className="bg-[#0a0a0a] border border-[#444] rounded px-2 py-1.5 text-xs text-white focus:border-[#d4af37] outline-none transition-colors resize-none"></textarea>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] uppercase text-[#888] font-bold">Kaedah Bayaran</label>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="bg-[#0a0a0a] border border-[#444] rounded px-2 py-1.5 text-xs text-white focus:border-[#d4af37] outline-none transition-colors">
                    <option value="Online Transfer">Online Transfer</option>
                    <option value="Tunai">Tunai</option>
                    <option value="DuitNow QR">DuitNow QR</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] uppercase text-[#888] font-bold">Status Bayaran</label>
                  <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="bg-[#0a0a0a] border border-[#444] rounded px-2 py-1.5 text-xs text-white focus:border-[#d4af37] outline-none transition-colors">
                    <option value="Bayaran Penuh">Bayaran Penuh</option>
                    <option value="Deposit">Deposit</option>
                    <option value="Belum Bayar">Belum Bayar</option>
                  </select>
                </div>
                {paymentStatus === 'Deposit' && (
                  <>
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] uppercase text-[#888] font-bold">Jumlah Deposit (RM)</label>
                      <input type="number" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} className="bg-[#0a0a0a] border border-[#444] rounded px-2 py-1.5 text-xs text-white focus:border-[#d4af37] outline-none transition-colors" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[9px] uppercase text-[#888] font-bold">Jumlah Baki (RM)</label>
                      <input type="text" readOnly value={(currentTotal - (parseFloat(amountPaid) || 0)).toFixed(2)} className="bg-[#111] border border-[#444] rounded px-2 py-1.5 text-xs text-[#ff4500] font-bold outline-none cursor-not-allowed" />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Cart */}
            <div className="bg-[#1a1a1a] p-4 border border-[#333] rounded flex flex-col">
              <h3 className="text-xs font-bold text-[#d4af37] mb-2 uppercase flex items-center gap-2 m-0 shrink-0">
                <div className="w-1 h-3 bg-[#d4af37]"></div> Item Pilihan
              </h3>
              
              <div className="flex-1 overflow-y-auto space-y-1 mb-2 pr-1 min-h-0">
                {cart.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-[#555] text-xs">Kosong</div>
                ) : (
                  cart.map(item => (
                    <div key={item.cartId} className="flex justify-between items-center text-[10px] bg-[#222] p-2 rounded">
                      <span className="truncate pr-2 text-white">{item.name}</span>
                      <div className="flex items-center shrink-0">
                        <span className="font-bold text-white">RM {item.price.toFixed(2)}</span>
                        <button onClick={() => removeFromCart(item.cartId)} className="text-[#8b0000] ml-2 hover:text-[#ff4500] transition-colors"><Trash size={12}/></button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              
              <div className="flex items-center gap-4 p-1 pb-2 shrink-0">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" checked={addonPJS} onChange={e => setAddonPJS(e.target.checked)} className="accent-[#d4af37]" />
                  <span className="text-[9px] text-[#aaa]">+ Fotostet (RM0.20)</span>
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" checked={addonSurat} onChange={e => setAddonSurat(e.target.checked)} className="accent-[#d4af37]" />
                  <span className="text-[9px] text-[#aaa]">+ Warna (RM0.50)</span>
                </label>
              </div>

              <div className="border-t border-[#333] pt-2 shrink-0">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-[10px] font-bold uppercase text-[#888]">Total Keseluruhan</span>
                  <span className="text-lg font-bold text-[#d4af37] font-[Cinzel]">RM {currentTotal.toFixed(2)}</span>
                </div>
                
                {paymentStatus === 'Deposit' && (
                  <>
                    <div className="flex justify-between items-center mb-1 text-xs">
                      <span className="text-[#888] uppercase">Deposit</span>
                      <span className="text-[#ffae00] font-bold">RM {(orderData.amountPaid || 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center mb-3 text-xs">
                      <span className="text-[#888] uppercase">Baki</span>
                      <span className="text-[#ff4500] font-bold">RM {(currentTotal - (orderData.amountPaid || 0)).toFixed(2)}</span>
                    </div>
                  </>
                )}
                {paymentStatus === 'Belum Bayar' && (
                  <div className="flex justify-between items-center mb-3 text-xs">
                    <span className="text-[#ff4500] uppercase font-bold">Status</span>
                    <span className="text-[#ff4500] font-bold">BELUM BAYAR</span>
                  </div>
                )}
                {paymentStatus === 'Bayaran Penuh' && (
                  <div className="flex justify-between items-center mb-3 text-xs">
                    <span className="text-green-500 uppercase font-bold">Status</span>
                    <span className="text-green-500 font-bold">BAYARAN PENUH</span>
                  </div>
                )}

                {/* Actions Grid */}
                <div className="grid grid-cols-2 gap-1.5 mb-1.5">
                  <button onClick={sendWhatsApp} className="bg-green-600 hover:bg-green-500 text-white text-[9px] font-bold py-1.5 rounded uppercase flex items-center justify-center gap-1 transition-colors"><MessageSquare size={12} /> WhatsApp</button>
                  <button onClick={() => setPrintMode('a5')} className="bg-white hover:bg-gray-200 text-black text-[9px] font-bold py-1.5 rounded uppercase flex items-center justify-center gap-1 transition-colors"><FileText size={12} /> Cetak A5</button>
                  <button onClick={connectBt} className={`bg-[#333] hover:bg-[#444] text-[#ccc] border ${btStatus.status === 'connected' ? 'border-green-500 text-green-400' : 'border-[#555]'} text-[9px] font-bold py-1.5 rounded uppercase flex items-center justify-center gap-1 transition-colors`}><Bluetooth size={12} /> {btStatus.status === 'connected' ? 'BT On' : 'Sambung BT'}</button>
                  <button onClick={printBluetoothDirect} className="bg-blue-600 hover:bg-blue-500 text-white text-[9px] font-bold py-1.5 rounded uppercase flex items-center justify-center gap-1 transition-colors"><Printer size={12} /> Cetak BT</button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 relative">
                  <button onClick={() => setPrintMode('thermal')} className="bg-blue-800 hover:bg-blue-700 text-white text-[9px] font-bold py-2 rounded uppercase flex items-center justify-center gap-1 transition-colors"><Monitor size={12} /> Thermal PC</button>
                  <button onClick={saveToClientList} className="bg-[#d4af37] hover:bg-[#ffae00] text-black text-[9px] font-bold py-2 rounded uppercase flex items-center justify-center gap-1 transition-colors"><Save size={12} /> {editIndex !== -1 ? 'Kemaskini' : 'Simpan'}</button>
                </div>
                {editIndex !== -1 && (
                  <button onClick={resetForm} className="w-full mt-1.5 bg-[#444] hover:bg-[#555] text-[#ccc] text-[9px] font-bold py-1.5 rounded uppercase transition-colors">Batal Edit</button>
                )}
              </div>
            </div>
          </div>

          {/* Client Database Row */}
          <div className="bg-[#0d0d0d] border border-[#333] rounded p-4 flex flex-col overflow-hidden min-h-[300px] md:min-h-0">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xs font-bold text-[#d4af37] uppercase flex items-center gap-2 m-0">
                <div className="w-1 h-3 bg-[#d4af37]"></div> Rekod Pelanggan Terkini
              </h3>
              <div className="flex gap-2">
                <label className="text-[9px] border border-[#555] px-2 py-1 rounded text-[#aaa] hover:bg-[#1a1a1a] hover:text-white cursor-pointer flex items-center gap-1 transition-colors m-0">
                  <Upload size={10} /> Import CSV
                  <input type="file" accept=".csv" onChange={importFromCSV} className="hidden" />
                </label>
                <button onClick={exportToCSV} className="text-[9px] border border-[#555] px-2 py-1 rounded text-[#aaa] hover:bg-[#1a1a1a] hover:text-white flex items-center gap-1 transition-colors m-0"><Download size={10} /> Export CSV</button>
              </div>
            </div>
            
            <div className="flex-1 overflow-auto border border-[#222] rounded relative">
              <table className="w-full text-[10px] text-left border-collapse">
                <thead className="bg-[#1a1a1a] text-[#d4af37] sticky top-0 z-10 shadow-sm border-b border-[#333]">
                  <tr>
                    <th className="p-2 w-[60px] font-bold font-sans">Aksi</th>
                    <th className="p-2 whitespace-nowrap font-bold font-sans">Tarikh</th>
                    <th className="p-2 font-bold font-sans">Nama Pelanggan</th>
                    <th className="p-2 whitespace-nowrap font-bold font-sans">No. Tel</th>
                    <th className="p-2 whitespace-nowrap font-bold font-sans">Jumlah</th>
                    <th className="p-2 font-bold font-sans">Status</th>
                    <th className="p-2 font-bold font-sans">Bayaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#151515]">
                  {clientsRecord.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-[#555] p-5 py-8 text-xs">Tiada rekod disimpan.</td></tr>
                  ) : (
                    clientsRecord.map((c, i) => (
                      <tr key={c.id} className="bg-[#0d0d0d] hover:bg-[#151515] transition-colors">
                        <td className="p-2 flex gap-2 text-[#888]">
                          <button onClick={() => editClient(i)} className="hover:text-white transition-colors" title="Edit"><Edit size={12} /></button>
                          <button onClick={() => deleteClient(i)} className="hover:text-[#ff4500] transition-colors" title="Padam"><Trash size={12} /></button>
                        </td>
                        <td className="p-2 whitespace-nowrap text-[#aaa]">{c.date}</td>
                        <td className="p-2 font-bold text-white truncate max-w-[150px]" title={c.name}>{c.name}</td>
                        <td className="p-2 text-[#aaa]">{c.phone}</td>
                        <td className="p-2 font-mono text-[#d4af37] font-bold">RM {Number(c.total).toFixed(2)}</td>
                        <td className={`p-2 font-bold uppercase text-[9px] ${c.paymentStatus === 'Belum Bayar' ? 'text-[#ff4500]' : (c.paymentStatus === 'Deposit' ? 'text-[#ffae00]' : 'text-green-500')}`}>{c.paymentStatus || 'Bayaran Penuh'}</td>
                        <td className="p-2 text-[#aaa] text-[9px] uppercase">{c.payment}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Status Bar */}
      <footer className="bg-[#111] border-t border-[#333] px-4 py-2 flex justify-between items-center text-[9px] text-[#666] tracking-widest shrink-0">
        <div>SYSTEM VERSION 4.2.1 | © 2024 HM ASSOCIATES</div>
        <div className="flex items-center gap-4 hidden sm:flex">
          <span>CLOUD SYNC: <strong className="text-green-600">ACTIVE</strong></span>
          <span>SESSION: <strong className="text-[#d4af37]">OFFICE_BALING_01</strong></span>
        </div>
      </footer>

      {/* --- HIDDEN PRINT AREAS --- */}
      <div id="print-area-a5" className="hidden">
        <div className="text-center border-b-2 border-black pb-3 mb-4">
          <div className="text-2xl font-bold font-cinzel">HAIRI MUSTAFA ASSOCIATES</div>
          <p className="text-sm">Peguam Syarie & Pesuruhjaya Sumpah</p>
          <p className="text-xs">Lot 02, Bangunan Arked Mara, 09100 Baling, Kedah. | Fon: 011-5653 1310</p>
        </div>
        <div className="flex justify-between mb-4 text-sm">
          <div className="w-[60%]">
            <strong>Kepada:</strong><br />
            <span>{orderData.name}</span><br />
            <span>{orderData.phone}</span><br />
            <span>{orderData.address || '-'}</span>
          </div>
          <div className="w-[40%] text-right">
            <strong>Tarikh:</strong> <span>{orderData.date}</span><br />
            <strong>Bayaran:</strong> <span>{orderData.payment}</span>
          </div>
        </div>
        <table className="w-full border-collapse text-sm mb-4">
          <thead>
            <tr>
              <th className="text-left border-b border-black p-1">Perkara</th>
              <th className="text-right border-b border-black p-1">Harga (RM)</th>
            </tr>
          </thead>
          <tbody>
            {cart.map(item => (
              <tr key={item.cartId}><td className="p-1 border-b border-[#ccc]">{item.name}</td><td className="p-1 border-b border-[#ccc] text-right">RM {item.price.toFixed(2)}</td></tr>
            ))}
            {addonPJS && <tr><td className="p-1">Fotostet Biasa</td><td className="p-1 text-right">RM 0.20</td></tr>}
            {addonSurat && <tr><td className="p-1">Fotostet Warna</td><td className="p-1 text-right">RM 0.50</td></tr>}
          </tbody>
        </table>
        <div className="text-right text-lg font-bold mt-4">Jumlah: RM {orderData.total.toFixed(2)}</div>
        {orderData.paymentStatus === 'Deposit' && (
           <div className="text-right text-sm">
             <div>Deposit: RM {(orderData.amountPaid || 0).toFixed(2)}</div>
             <div><strong>Baki: RM {(orderData.total - (orderData.amountPaid || 0)).toFixed(2)}</strong></div>
           </div>
        )}
        {orderData.paymentStatus === 'Belum Bayar' && (
           <div className="text-right text-sm font-bold mt-1">Status: BELUM BAYAR</div>
        )}
        {(!orderData.paymentStatus || orderData.paymentStatus === 'Bayaran Penuh') && (
           <div className="text-right text-sm mt-1">Status: BAYARAN PENUH</div>
        )}
        <div className="mt-8 text-center text-xs"><p>Terima Kasih atas urusan anda.</p></div>
      </div>

      <div id="print-area-thermal" className="hidden">
        <div className="w-full font-[Courier] text-xs">
          <div className="text-center font-bold">HAIRI MUSTAFA ASSOCIATES</div>
          <div className="text-center">Peguam Syarie & PJS</div>
          <div className="text-center">011-5653 1310</div>
          <div className="border-b border-dashed border-black my-1"></div>
          <div>Tarikh: <span>{orderData.date}</span></div>
          <div>Nama: <span>{orderData.name}</span></div>
          <div className="border-b border-dashed border-black my-1"></div>
          <div className="w-full">
            {cart.map(item => (
              <div key={item.cartId} className="flex justify-between"><span>{item.name}</span><span>{item.price.toFixed(2)}</span></div>
            ))}
            {addonPJS && <div className="flex justify-between"><span>Fotostet Biasa</span><span>0.20</span></div>}
            {addonSurat && <div className="flex justify-between"><span>Fotostet Warna</span><span>0.50</span></div>}
          </div>
          <div className="border-b border-dashed border-black my-1"></div>
          <div className="flex justify-between font-bold text-sm"><span>JUMLAH:</span><span>RM {orderData.total.toFixed(2)}</span></div>
          {orderData.paymentStatus === 'Deposit' && (
            <>
              <div className="flex justify-between text-xs"><span>DEPOSIT:</span><span>RM {(orderData.amountPaid || 0).toFixed(2)}</span></div>
              <div className="flex justify-between text-xs"><span>BAKI:</span><span>RM {(orderData.total - (orderData.amountPaid || 0)).toFixed(2)}</span></div>
            </>
          )}
          {orderData.paymentStatus === 'Belum Bayar' && (
             <div className="flex justify-between text-xs font-bold text-black mt-1"><span>STATUS:</span><span>BELUM BAYAR</span></div>
          )}
           {(!orderData.paymentStatus || orderData.paymentStatus === 'Bayaran Penuh') && (
             <div className="flex justify-between text-xs text-black mt-1"><span>STATUS:</span><span>BAYARAN PENUH</span></div>
          )}
          <div className="text-center mt-2">Terima Kasih</div>
        </div>
      </div>

    </div>
  );
}

