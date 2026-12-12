import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Plus,
  Trash2,
  Pencil,
  GripVertical,
  Search,
  ChevronDown,
  ChevronUp,
  Package,
  ArrowUp,
  ArrowDown,
  Upload,
  Loader2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import ImagePasteUpload from "@/components/ImagePasteUpload";

type Category = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  image_url: string | null;
};

const AdminCategories = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingNew, setUploadingNew] = useState(false);

  const [editing, setEditing] = useState<Category | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editSortOrder, setEditSortOrder] = useState<number>(1);
  const [editImageUrl, setEditImageUrl] = useState("");
  const [uploadingEdit, setUploadingEdit] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryProducts, setCategoryProducts] = useState<Record<string, any[]>>({});
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // State kéo thả vị trí
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const fetchCategories = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      toast.error("Không tải được danh mục", { description: error.message });
    }
    setCategories((data as Category[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const generateSlug = (name: string) =>
    name.toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9]/g, "");

  // Hàm upload file ảnh trực tiếp lên Supabase Storage
  const uploadCategoryFile = async (file: File, target: "new" | "edit") => {
    if (!file.type.startsWith("image/")) {
      toast.error("Vui lòng chỉ chọn hoặc dán tệp hình ảnh!");
      return;
    }

    target === "new" ? setUploadingNew(true) : setUploadingEdit(true);
    try {
      const ext = file.name?.split(".").pop() || "png";
      const filePath = `categories/${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 8)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        toast.error("Upload ảnh thất bại", { description: uploadError.message });
        return;
      }

      const { data } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      if (data?.publicUrl) {
        if (target === "new") {
          setNewImageUrl(data.publicUrl);
        } else {
          setEditImageUrl(data.publicUrl);
        }
        toast.success("Đã tải ảnh lên thành công!");
      }
    } catch (err: any) {
      toast.error("Lỗi khi tải ảnh lên", { description: err?.message });
    } finally {
      target === "new" ? setUploadingNew(false) : setUploadingEdit(false);
    }
  };

  // Bắt sự kiện Ctrl+V dán ảnh từ clipboard
  const handlePasteImage = (
    e: React.ClipboardEvent,
    target: "new" | "edit"
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          uploadCategoryFile(file, target);
          break;
        }
      }
    }
  };

  // Lưu lại thứ tự mới 1..n lên Supabase
  const persistOrder = async (nextList: Category[]) => {
    const normalized = nextList.map((item, idx) => ({
      ...item,
      sort_order: idx + 1,
    }));
    setCategories(normalized);
    setReordering(true);

    try {
      const results = await Promise.all(
        normalized.map((item) =>
          supabase
            .from("categories")
            .update({ sort_order: item.sort_order })
            .eq("id", item.id)
        )
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) {
        toast.error("Lưu thứ tự thất bại", { description: failed.error.message });
        await fetchCategories();
      } else {
        toast.success("Đã cập nhật vị trí danh mục!");
      }
    } finally {
      setReordering(false);
    }
  };

  const handleMove = async (id: string, direction: "up" | "down") => {
    if (reordering) return;
    const index = categories.findIndex((c) => c.id === id);
    if (index === -1) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= categories.length) return;

    const updated = [...categories];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    await persistOrder(updated);
  };

  const handleDrop = async (targetId: string) => {
    if (!draggedId || draggedId === targetId || reordering) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const fromIndex = categories.findIndex((c) => c.id === draggedId);
    const toIndex = categories.findIndex((c) => c.id === targetId);
    setDraggedId(null);
    setDragOverId(null);

    if (fromIndex === -1 || toIndex === -1) return;

    const updated = [...categories];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    await persistOrder(updated);
  };

  const handleAdd = async () => {
    if (!newName.trim()) {
      toast.error("Vui lòng nhập tên danh mục!");
      return;
    }
    if (uploadingNew) {
      toast.warning("Đang tải ảnh lên, vui lòng đợi 1 giây...");
      return;
    }

    const slug = newSlug.trim() || generateSlug(newName);
    const maxOrder =
      categories.length > 0
        ? Math.max(...categories.map((c) => c.sort_order ?? 0))
        : 0;

    const { error } = await supabase.from("categories").insert({
      name: newName.trim(),
      slug,
      sort_order: maxOrder + 1,
      image_url: newImageUrl.trim() || null,
    } as any);

    if (error) {
      toast.error("Thêm danh mục thất bại", { description: error.message });
      return;
    }

    toast.success("Đã thêm danh mục!");
    setNewName("");
    setNewSlug("");
    setNewImageUrl("");
    fetchCategories();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Xoá danh mục này?")) return;
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) {
      toast.error("Xoá thất bại", { description: error.message });
      return;
    }
    toast.success("Đã xoá danh mục!");
    fetchCategories();
  };

  const startEdit = (cat: Category) => {
    setEditing(cat);
    setEditName(cat.name);
    setEditSlug(cat.slug);
    setEditSortOrder(cat.sort_order ?? 1);
    setEditImageUrl(cat.image_url || "");
  };

  const handleUpdate = async () => {
    if (!editing || !editName.trim()) return;
    if (uploadingEdit) {
      toast.warning("Đang tải ảnh lên, vui lòng đợi 1 giây...");
      return;
    }

    const { error } = await supabase
      .from("categories")
      .update({
        name: editName.trim(),
        slug: editSlug.trim() || generateSlug(editName),
        sort_order: Number(editSortOrder) || 1,
        image_url: editImageUrl.trim() || null,
      })
      .eq("id", editing.id);

    if (error) {
      toast.error("Cập nhật thất bại", { description: error.message });
      return;
    }

    toast.success("Đã cập nhật danh mục!");
    setEditing(null);
    fetchCategories();
  };

  const toggleCategoryProducts = async (categoryName: string) => {
    if (expandedCategory === categoryName) {
      setExpandedCategory(null);
      return;
    }
    setExpandedCategory(categoryName);
    if (!categoryProducts[categoryName]) {
      setLoadingProducts(true);
      const { data } = await supabase
        .from("products")
        .select("id, name, price, stock, status")
        .eq("category", categoryName)
        .order("created_at", { ascending: false });
      setCategoryProducts((prev) => ({ ...prev, [categoryName]: data || [] }));
      setLoadingProducts(false);
    }
  };

  const formatVND = (n: number) => n.toLocaleString("vi-VN") + "đ";

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isSearching = searchQuery.trim().length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl font-bold text-primary neon-text">
          QUẢN LÝ DANH MỤC
        </h1>
        <span className="text-xs text-muted-foreground">
          Kéo thả dòng hoặc bấm mũi tên ↑ ↓ để đổi vị trí hiển thị
        </span>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Tìm tên danh mục..."
          className="w-full bg-muted border border-border rounded-lg py-2 pl-9 pr-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
        />
      </div>

      {/* Add form */}
      <div
        onPaste={(e) => handlePasteImage(e, "new")}
        className="bg-card border border-border rounded-xl p-4 neon-card space-y-3"
      >
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium text-foreground mb-1 block">
              Tên danh mục
            </label>
            <input
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setNewSlug(generateSlug(e.target.value));
              }}
              placeholder="VD: Max Level"
              className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm"
            />
          </div>
          <div className="w-40">
            <label className="text-sm font-medium text-foreground mb-1 block">
              Slug
            </label>
            <input
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              placeholder="maxlevel"
              className="w-full bg-muted border border-border rounded-lg py-2.5 px-4 text-foreground focus:outline-none focus:border-primary transition-all text-sm font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[240px]">
            <ImagePasteUpload
              value={newImageUrl}
              onChange={setNewImageUrl}
              label="Ảnh danh mục (Bấm vào ô dưới rồi Ctrl+V dán ảnh, hoặc chọn tệp)"
              placeholder="Dán ảnh (Ctrl+V) hoặc dán link ảnh..."
            />
          </div>

          {/* Nút chọn file trực tiếp dự phòng */}
          <label className="flex items-center gap-1.5 px-3 py-2.5 bg-muted hover:bg-muted/80 border border-border rounded-lg text-xs font-medium text-foreground cursor-pointer transition-colors">
            {uploadingNew ? (
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
            ) : (
              <Upload className="w-4 h-4 text-primary" />
            )}
            <span>{uploadingNew ? "Đang tải..." : "Chọn ảnh"}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingNew}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadCategoryFile(f, "new");
                e.target.value = "";
              }}
            />
          </label>

          {newImageUrl && (
            <div className="relative w-11 h-11 rounded-lg overflow-hidden border border-border shrink-0">
              <img
                src={newImageUrl}
                alt="Preview"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setNewImageUrl("")}
                className="absolute top-0 right-0 bg-black/70 text-white p-0.5 rounded-bl"
                title="Xóa ảnh"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={uploadingNew}
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2.5 gradient-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> Thêm
          </button>
        </div>
      </div>

      {/* List */}
      <div className="bg-card border border-border rounded-xl overflow-hidden neon-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="text-left px-4 py-3 font-semibold text-foreground">
                Thứ tự
              </th>
              <th className="text-left px-4 py-3 font-semibold text-foreground">
                Ảnh
              </th>
              <th className="text-left px-4 py-3 font-semibold text-foreground">
                Tên
              </th>
              <th className="text-left px-4 py-3 font-semibold text-foreground">
                Slug
              </th>
              <th className="text-left px-4 py-3 font-semibold text-foreground">
                Sản phẩm
              </th>
              <th className="text-right px-4 py-3 font-semibold text-foreground">
                Hành động
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-muted-foreground">
                  Đang tải...
                </td>
              </tr>
            ) : filteredCategories.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-muted-foreground">
                  {searchQuery ? "Không tìm thấy danh mục" : "Chưa có danh mục"}
                </td>
              </tr>
            ) : (
              filteredCategories.map((c, idx) => {
                const fullIndex = categories.findIndex((item) => item.id === c.id);
                return (
                  <React.Fragment key={c.id}>
                    <tr
                      draggable={!isSearching && editing?.id !== c.id}
                      onPaste={(e) => {
                        if (editing?.id === c.id) handlePasteImage(e, "edit");
                      }}
                      onDragStart={() => setDraggedId(c.id)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverId !== c.id) setDragOverId(c.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverId === c.id) setDragOverId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDrop(c.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverId(null);
                      }}
                      className={`border-b border-border hover:bg-muted/30 transition-colors ${
                        draggedId === c.id ? "opacity-50" : ""
                      } ${
                        dragOverId === c.id
                          ? "border-t-2 border-t-primary bg-primary/5"
                          : ""
                      }`}
                    >
                      <td className="px-4 py-3 text-muted-foreground">
                        {editing?.id === c.id ? (
                          <input
                            type="number"
                            min={1}
                            value={editSortOrder}
                            onChange={(e) =>
                              setEditSortOrder(Number(e.target.value))
                            }
                            className="bg-muted border border-border rounded px-2 py-1 text-sm w-16 font-mono text-foreground"
                          />
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <GripVertical
                              className={`w-4 h-4 ${
                                isSearching
                                  ? "opacity-30"
                                  : "cursor-grab active:cursor-grabbing text-foreground/70"
                              }`}
                            />
                            <span className="font-mono font-bold text-primary min-w-[20px]">
                              {c.sort_order ?? idx + 1}
                            </span>
                            {!isSearching && (
                              <div className="flex items-center gap-0.5 ml-1">
                                <button
                                  type="button"
                                  disabled={fullIndex <= 0 || reordering}
                                  onClick={() => handleMove(c.id, "up")}
                                  className="p-1 rounded hover:bg-muted disabled:opacity-30 text-foreground"
                                  title="Đẩy lên trên"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    fullIndex === categories.length - 1 ||
                                    reordering
                                  }
                                  onClick={() => handleMove(c.id, "down")}
                                  className="p-1 rounded hover:bg-muted disabled:opacity-30 text-foreground"
                                  title="Đẩy xuống dưới"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editing?.id === c.id ? (
                          <div className="min-w-[240px] space-y-1.5">
                            <ImagePasteUpload
                              value={editImageUrl}
                              onChange={setEditImageUrl}
                              placeholder="Dán ảnh (Ctrl+V) hoặc nhập link..."
                            />
                            <div className="flex items-center gap-2">
                              <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-muted hover:bg-muted/80 border border-border rounded text-xs cursor-pointer text-foreground">
                                {uploadingEdit ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                                ) : (
                                  <Upload className="w-3.5 h-3.5 text-primary" />
                                )}
                                <span>
                                  {uploadingEdit ? "Đang tải..." : "Chọn ảnh"}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  disabled={uploadingEdit}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) uploadCategoryFile(f, "edit");
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                              {editImageUrl && (
                                <img
                                  src={editImageUrl}
                                  alt="Preview"
                                  className="w-8 h-8 rounded object-cover border border-border"
                                />
                              )}
                            </div>
                          </div>
                        ) : c.image_url ? (
                          <img
                            src={c.image_url}
                            alt={c.name}
                            className="w-10 h-10 rounded object-cover border border-border"
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-foreground font-medium">
                        {editing?.id === c.id ? (
                          <input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="bg-muted border border-border rounded px-2 py-1 text-sm w-full"
                          />
                        ) : (
                          c.name
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground font-mono text-xs">
                        {editing?.id === c.id ? (
                          <input
                            value={editSlug}
                            onChange={(e) => setEditSlug(e.target.value)}
                            className="bg-muted border border-border rounded px-2 py-1 text-sm w-full font-mono"
                          />
                        ) : (
                          c.slug
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleCategoryProducts(c.name)}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Package className="w-3.5 h-3.5" />
                          <span>Xem SP</span>
                          {expandedCategory === c.name ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {editing?.id === c.id ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={uploadingEdit}
                              onClick={handleUpdate}
                              className="px-3 py-1.5 gradient-primary text-primary-foreground rounded text-xs font-semibold disabled:opacity-50"
                            >
                              {uploadingEdit ? "Đang tải..." : "Lưu"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing(null)}
                              className="px-3 py-1.5 bg-muted text-muted-foreground rounded text-xs"
                            >
                              Huỷ
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => startEdit(c)}
                              className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(c.id)}
                              className="p-2 rounded-lg hover:bg-muted transition-colors text-destructive"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                    {expandedCategory === c.name && (
                      <tr>
                        <td colSpan={6} className="bg-muted/20 px-4 py-3">
                          {loadingProducts ? (
                            <p className="text-xs text-muted-foreground">
                              Đang tải sản phẩm...
                            </p>
                          ) : !categoryProducts[c.name] ||
                            categoryProducts[c.name].length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Chưa có sản phẩm nào trong danh mục này.
                            </p>
                          ) : (
                            <div className="space-y-1 max-h-60 overflow-y-auto">
                              <p className="text-xs font-bold text-foreground mb-2">
                                <Package className="w-3.5 h-3.5 inline mr-1 text-primary" />
                                {categoryProducts[c.name].length} sản phẩm
                              </p>
                              {categoryProducts[c.name].map((p: any) => (
                                <div
                                  key={p.id}
                                  className="flex items-center justify-between bg-card border border-border rounded-lg px-3 py-2"
                                >
                                  <span className="text-sm text-foreground font-medium truncate">
                                    {p.name}
                                  </span>
                                  <div className="flex items-center gap-3 shrink-0 text-xs">
                                    <span className="font-mono text-primary font-bold">
                                      {formatVND(p.price)}
                                    </span>
                                    <span
                                      className={
                                        p.stock === 0
                                          ? "text-destructive font-bold"
                                          : "text-muted-foreground"
                                      }
                                    >
                                      {p.stock === 0
                                        ? "Hết hàng"
                                        : `Kho: ${p.stock}`}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-xs ${
                                        p.status === "active"
                                          ? "bg-primary/10 text-primary"
                                          : "bg-muted text-muted-foreground"
                                      }`}
                                    >
                                      {p.status === "active" ? "Đang bán" : "Ẩn"}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminCategories;
