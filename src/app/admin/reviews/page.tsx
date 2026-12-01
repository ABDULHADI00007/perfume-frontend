"use client";

import React, { useEffect, useState, useCallback } from "react";
import { adminService } from "@/features/admin/services/adminService";
import { AdminReview } from "@/features/admin/types";
import { useAdminAuth } from "@/features/admin/context/AdminAuthContext";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { TableActionButton, TableActionGroup } from "@/components/admin/TableAction";
import { AdminFilterBar } from "@/components/admin/AdminFilterBar";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Icons } from "@/components/ui/icons";
import { formatDate } from "@/lib/utils";

export default function AdminReviewsPage() {
  const { hasPermission } = useAdminAuth();
  const initialCached = adminService.getCachedReviews();
  const [reviews, setReviews] = useState<AdminReview[]>(initialCached || []);
  const [isLoading, setIsLoading] = useState(!initialCached);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [selectedReview, setSelectedReview] = useState<AdminReview | null>(null);
  const [reviewToDelete, setReviewToDelete] = useState<AdminReview | null>(null);
  const [isDeleteLoading, setIsDeleteLoading] = useState(false);

  const fetchReviews = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoading(true);
      setError(null);
      const data = await adminService.getAdminReviews(true);
      setReviews(data);
    } catch (err: unknown) {
      if (!isSilent) {
        setError(err instanceof Error ? err.message : "Failed to load reviews");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasPermission("reviews.read")) {
      fetchReviews(Boolean(adminService.getCachedReviews()));
    }
  }, [fetchReviews, hasPermission]);

  if (!hasPermission("reviews.read")) {
    return <AdminAccessDenied requiredPermission="reviews.read" />;
  }

  const handleModerate = async (reviewId: string, nextStatus: "approved" | "rejected") => {
    try {
      setModeratingId(reviewId);
      setError(null);
      await adminService.moderateReview(reviewId, nextStatus);
      setReviews((prev) =>
        prev.map((r) => (r._id === reviewId ? { ...r, status: nextStatus } : r))
      );
      setSuccessMessage(`Review marked as ${nextStatus}.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchReviews(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : `Failed to ${nextStatus} review`);
    } finally {
      setModeratingId(null);
    }
  };

  const handleDelete = async () => {
    if (!reviewToDelete) return;
    try {
      setIsDeleteLoading(true);
      setError(null);
      await adminService.deleteReview(reviewToDelete._id);
      setSuccessMessage("Review permanently deleted.");
      setReviewToDelete(null);
      fetchReviews();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete review");
      setReviewToDelete(null);
    } finally {
      setIsDeleteLoading(false);
    }
  };

  const filteredReviews = reviews.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchProduct = r.product?.name?.toLowerCase().includes(q);
      const matchCustomer = r.customerName?.toLowerCase().includes(q) || r.customerEmail?.toLowerCase().includes(q);
      const matchComment = r.comment?.toLowerCase().includes(q) || r.title?.toLowerCase().includes(q);
      return Boolean(matchProduct || matchCustomer || matchComment);
    }
    return true;
  });

  const columns: Column<AdminReview>[] = [
    {
      header: "Product",
      cell: (row) => (
        <span className="font-semibold text-xs text-foreground block">
          {row.product?.name || "Product Review"}
        </span>
      ),
    },
    {
      header: "Customer",
      cell: (row) => (
        <div>
          <span className="font-medium text-xs text-foreground block">{row.customerName}</span>
          <p className="text-[11px] text-foreground-muted">{row.customerEmail}</p>
        </div>
      ),
    },
    {
      header: "Rating",
      cell: (row) => (
        <div className="flex items-center space-x-1 text-primary">
          {Array.from({ length: 5 }).map((_, i) => (
            <Icons.Star
              key={i}
              size={12}
              className={i < row.rating ? "fill-primary text-primary" : "text-border"}
            />
          ))}
          <span className="text-xs font-mono ml-1 text-foreground font-semibold">
            {row.rating}/5
          </span>
        </div>
      ),
    },
    {
      header: "Comment",
      cell: (row) => (
        <button
          type="button"
          onClick={() => setSelectedReview(row)}
          className="text-left max-w-xs sm:max-w-sm group cursor-pointer focus:outline-none"
          title="Click to view full comment"
        >
          {row.title && (
            <p className="font-semibold text-xs text-foreground mb-0.5 truncate group-hover:text-[#0C134F] transition-colors">
              {row.title}
            </p>
          )}
          <p className="text-xs text-foreground-muted line-clamp-1 leading-relaxed font-serif italic group-hover:text-slate-800 transition-colors">
            &ldquo;{row.comment}&rdquo;
          </p>
          {row.comment && row.comment.length > 45 && (
            <span className="inline-block mt-1 text-[10.5px] font-sans font-semibold text-[#0C134F] group-hover:underline">
              View full comment →
            </span>
          )}
        </button>
      ),
    },
    {
      header: "Date",
      cell: (row) => (
        <span className="text-xs text-foreground-muted">{formatDate(row.createdAt)}</span>
      ),
    },
    {
      header: "Status",
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      header: "Actions",
      align: "right",
      cell: (row) => (
        <TableActionGroup>
          {hasPermission("reviews.moderate") && (
            <>
              {row.status !== "approved" && (
                <TableActionButton
                  variant="success"
                  disabled={moderatingId === row._id}
                  onClick={() => handleModerate(row._id, "approved")}
                >
                  {moderatingId === row._id ? "Saving..." : "Approve"}
                </TableActionButton>
              )}
              {row.status !== "rejected" && (
                <TableActionButton
                  variant="ghost"
                  disabled={moderatingId === row._id}
                  onClick={() => handleModerate(row._id, "rejected")}
                >
                  {moderatingId === row._id ? "Saving..." : "Reject"}
                </TableActionButton>
              )}
              <TableActionButton
                variant="destructive"
                onClick={() => setReviewToDelete(row)}
              >
                Delete
              </TableActionButton>
            </>
          )}
        </TableActionGroup>
      ),
    },
  ];

  return (
    <div className="space-y-6 font-sans">
      <AdminPageHeader
        category="MARKETING"
        title="Reviews Moderation"
        description="Verify testimonials from authentic perfume connoisseurs, approve ratings, and manage public visibility."
        count={reviews.length}
        breadcrumbs={[{ label: "Reviews" }]}
      />

      {error && (
        <div className="p-4 bg-status-error/10 border border-status-error/20 text-status-error text-xs font-medium rounded-lg">
          {error}
        </div>
      )}
      {successMessage && (
        <div className="p-4 bg-status-success/10 border border-status-success/20 text-status-success text-xs font-medium rounded-lg">
          {successMessage}
        </div>
      )}

      {/* Filter Bar */}
      <AdminFilterBar
        hasActiveFilters={Boolean(search || statusFilter)}
        resetLabel="RESET FILTERS"
        onReset={() => {
          setSearch("");
          setStatusFilter("");
          setPage(1);
        }}
      >
        <Input
          placeholder="Search by customer, product, or comment..."
          value={search}
          leftIcon={<Icons.Search size={15} className="text-[#64748B]" />}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="w-full text-xs"
        />

        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { label: "All Review Statuses", value: "" },
            { label: "Pending Verification", value: "pending" },
            { label: "Approved", value: "approved" },
            { label: "Rejected", value: "rejected" },
          ]}
        />
      </AdminFilterBar>

      <DataTable
        columns={columns}
        data={filteredReviews.slice((page - 1) * limit, page * limit)}
        isLoading={isLoading}
        emptyMessage="No customer reviews found."
      />

      {/* Pagination & Page Limit Bar */}
      {filteredReviews.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4">
          <div className="flex items-center gap-3 text-xs text-slate-600 font-sans">
            <span>
              Showing{" "}
              <strong className="text-[#0C134F]">
                {(page - 1) * limit + 1}–{Math.min(page * limit, filteredReviews.length)}
              </strong>{" "}
              of <strong className="text-[#0C134F]">{filteredReviews.length}</strong> reviews
            </span>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Per page:</span>
              <div className="w-24">
                <Select
                  value={String(limit)}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  options={[
                    { label: "5", value: "5" },
                    { label: "10", value: "10" },
                    { label: "20", value: "20" },
                    { label: "50", value: "50" },
                    { label: "100", value: "100" },
                  ]}
                />
              </div>
            </div>
          </div>

          {Math.ceil(filteredReviews.length / limit) > 1 && (
            <Pagination
              currentPage={page}
              totalPages={Math.ceil(filteredReviews.length / limit)}
              onPageChange={(p) => setPage(p)}
              variant="admin"
            />
          )}
        </div>
      )}

      {/* Full Comment Preview Modal */}
      {selectedReview && (
        <Modal
          isOpen={Boolean(selectedReview)}
          onClose={() => setSelectedReview(null)}
          title={selectedReview.title || "Customer Review"}
          description={`Submitted for ${selectedReview.product?.name || "Fragrance"} on ${formatDate(selectedReview.createdAt)}`}
          maxWidth="lg"
        >
          <div className="space-y-4 font-sans text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
              <div>
                <p className="font-semibold text-slate-900 text-sm">
                  {selectedReview.customerName}
                </p>
                <p className="text-[11px] text-slate-500 font-mono">
                  {selectedReview.customerEmail}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-0.5 text-[#590B16]">
                  {[...Array(5)].map((_, i) => (
                    <Icons.Star
                      key={i}
                      size={13}
                      className={
                        i < selectedReview.rating
                          ? "fill-[#590B16] text-[#590B16]"
                          : "text-slate-300"
                      }
                    />
                  ))}
                  <span className="ml-1.5 font-mono font-bold text-slate-700">
                    {selectedReview.rating}/5
                  </span>
                </div>
                <StatusBadge status={selectedReview.status} />
              </div>
            </div>

            <div className="p-4 bg-[#FAF8F5] rounded-xl border border-stone-200/80 max-h-72 overflow-y-auto">
              <p className="text-sm text-slate-800 leading-relaxed font-serif italic whitespace-pre-wrap break-words">
                &ldquo;{selectedReview.comment}&rdquo;
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              {hasPermission("reviews.moderate") && selectedReview.status !== "approved" && (
                <Button
                  type="button"
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                  disabled={moderatingId === selectedReview._id}
                  onClick={async () => {
                    const id = selectedReview._id;
                    await handleModerate(id, "approved");
                    setSelectedReview((prev) =>
                      prev ? { ...prev, status: "approved" } : null
                    );
                  }}
                >
                  {moderatingId === selectedReview._id ? "Saving..." : "Approve"}
                </Button>
              )}
              {hasPermission("reviews.moderate") && selectedReview.status !== "rejected" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-xs border-rose-200 text-rose-600 hover:bg-rose-50"
                  disabled={moderatingId === selectedReview._id}
                  onClick={async () => {
                    const id = selectedReview._id;
                    await handleModerate(id, "rejected");
                    setSelectedReview((prev) =>
                      prev ? { ...prev, status: "rejected" } : null
                    );
                  }}
                >
                  {moderatingId === selectedReview._id ? "Saving..." : "Reject"}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="text-xs"
                onClick={() => setSelectedReview(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(reviewToDelete)}
        onClose={() => setReviewToDelete(null)}
        onConfirm={handleDelete}
        title="Delete Review"
        message={`Are you sure you want to permanently remove this review from ${reviewToDelete?.customerName}? This action cannot be undone.`}
        confirmLabel="Delete Review"
        isDestructive
        isLoading={isDeleteLoading}
      />
    </div>
  );
}
