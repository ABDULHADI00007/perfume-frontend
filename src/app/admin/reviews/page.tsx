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
        <div className="min-w-[220px] max-w-md">
          {row.title && <p className="font-semibold text-xs text-foreground mb-0.5">{row.title}</p>}
          <p className="text-xs text-foreground-muted leading-relaxed font-serif italic whitespace-normal break-words">
            &ldquo;{row.comment}&rdquo;
          </p>
        </div>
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
