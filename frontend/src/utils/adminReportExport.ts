import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { IAdminReportResponse } from '../types/dashboard';
import { formatDateWithTime } from './date';

declare module 'jspdf' {
    interface jsPDF {
        lastAutoTable?: {
            finalY: number;
        };
    }
}

const sanitizeCsvCell = (raw: unknown): string => {
    const str = raw === null || raw === undefined ? '' : String(raw);
    const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    const escaped = formulaSafe.replace(/"/g, '""');
    return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
};

const formatInrAscii = (amount: number): string =>
    `INR ${Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const buildReportFileBase = (report: IAdminReportResponse): string => {
    const slug = report.rangeLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    return `restro_report_${slug || report.period}`;
};

export const downloadAdminReportCsv = (report: IAdminReportResponse, customBaseName?: string): void => {
    const lines: string[] = [];
    const pushRow = (cells: unknown[]) => lines.push(cells.map(sanitizeCsvCell).join(','));

    pushRow(['Restro Platform Report']);
    pushRow(['Period', report.rangeLabel]);
    pushRow(['Start Date (UTC)', report.startDate]);
    pushRow(['End Date (UTC)', report.endDate]);
    pushRow(['Generated At', new Date().toISOString()]);
    lines.push('');

    pushRow(['EXECUTIVE SUMMARY']);
    pushRow(['Metric', 'Value']);
    pushRow(['Paid Orders', report.summary.totalOrders]);
    pushRow(['Total Revenue (INR)', report.summary.totalRevenue.toFixed(2)]);
    pushRow(['Average Order Value (INR)', report.summary.averageOrderValue.toFixed(2)]);
    pushRow(['Delivered Orders', report.summary.deliveredOrders]);
    pushRow(['Cancelled / Failed Orders', report.summary.cancelledOrFailedOrders]);
    pushRow(['Online (Stripe) Orders', report.summary.stripeOrders]);
    pushRow(['Online (Stripe) Revenue (INR)', report.summary.stripeRevenue.toFixed(2)]);
    pushRow(['Cash on Delivery Orders', report.summary.codOrders]);
    pushRow(['Cash on Delivery Revenue (INR)', report.summary.codRevenue.toFixed(2)]);
    pushRow(['New Customers', report.summary.newCustomers]);
    pushRow(['New Branches', report.summary.newBranches]);
    lines.push('');

    pushRow(['BRANCH PERFORMANCE']);
    pushRow([
        'Branch Name',
        'Paid Orders',
        'Delivered',
        'Stripe Revenue (INR)',
        'COD Revenue (INR)',
        'Total Revenue (INR)',
    ]);
    report.branchBreakdown.forEach((b) =>
        pushRow([
            b.branchName,
            b.ordersCount,
            b.deliveredCount,
            b.stripeRevenue.toFixed(2),
            b.codRevenue.toFixed(2),
            b.revenue.toFixed(2),
        ]),
    );
    lines.push('');

    pushRow(['TIMELINE BREAKDOWN']);
    pushRow(['Period Bucket', 'Paid Orders', 'Revenue (INR)', 'New Customers', 'New Branches']);
    report.timeline.forEach((t) =>
        pushRow([t.label, t.orders, t.revenue.toFixed(2), t.newCustomers, t.newBranches]),
    );
    lines.push('');

    pushRow(['ORDER LEDGER']);
    pushRow([
        'Order ID',
        'Date & Time',
        'Customer Name',
        'Customer Email',
        'Branch',
        'Payment Method',
        'Payment Status',
        'Order Status',
        'Amount (INR)',
    ]);
    report.orders.forEach((o) =>
        pushRow([
            o.orderId,
            o.createdAt ? formatDateWithTime(o.createdAt) : '',
            o.customerName,
            o.customerEmail,
            o.branchName,
            o.paymentMethod.toUpperCase(),
            o.paymentStatus,
            o.status,
            o.totalAmount.toFixed(2),
        ]),
    );

    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${customBaseName || buildReportFileBase(report)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

export const downloadAdminReportPdf = (report: IAdminReportResponse, customBaseName?: string): void => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFillColor(79, 70, 229);
    doc.rect(0, 0, pageWidth, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text('Restro SuperAdmin Analytics Report', 14, 12);
    doc.setFontSize(9.5);
    doc.text(`Range: ${report.rangeLabel}`, 14, 19);
    doc.text(`Generated: ${formatDateWithTime(new Date().toISOString())}`, pageWidth - 14, 19, {
        align: 'right',
    });

    doc.setTextColor(15, 23, 42);
    autoTable(doc, {
        startY: 32,
        head: [['Executive Metric', 'Value', 'Payment & Growth', 'Value']],
        body: [
            [
                'Paid Orders',
                String(report.summary.totalOrders),
                'Stripe Orders / Revenue',
                `${report.summary.stripeOrders} / ${formatInrAscii(report.summary.stripeRevenue)}`,
            ],
            [
                'Total Revenue',
                formatInrAscii(report.summary.totalRevenue),
                'COD Orders / Revenue',
                `${report.summary.codOrders} / ${formatInrAscii(report.summary.codRevenue)}`,
            ],
            [
                'Avg Order Value',
                formatInrAscii(report.summary.averageOrderValue),
                'New Customers',
                String(report.summary.newCustomers),
            ],
            [
                'Delivered / Inactive',
                `${report.summary.deliveredOrders} / ${report.summary.cancelledOrFailedOrders}`,
                'New Branches',
                String(report.summary.newBranches),
            ],
        ],
        headStyles: { fillColor: [30, 41, 59], fontSize: 8.5 },
        styles: { fontSize: 8.5, cellPadding: 2.5 },
    });

    let nextY = (doc.lastAutoTable?.finalY ?? 72) + 8;
    doc.setFontSize(11);
    doc.text('Branch Performance', 14, nextY);
    autoTable(doc, {
        startY: nextY + 3,
        head: [['Branch', 'Orders', 'Delivered', 'Stripe', 'COD', 'Total Revenue']],
        body:
            report.branchBreakdown.length > 0
                ? report.branchBreakdown.map((b) => [
                      b.branchName,
                      String(b.ordersCount),
                      String(b.deliveredCount),
                      formatInrAscii(b.stripeRevenue),
                      formatInrAscii(b.codRevenue),
                      formatInrAscii(b.revenue),
                  ])
                : [['No branch orders in this period', '-', '-', '-', '-', '-']],
        headStyles: { fillColor: [79, 70, 229], fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2 },
    });

    nextY = (doc.lastAutoTable?.finalY ?? nextY + 25) + 8;
    if (nextY > 255) {
        doc.addPage();
        nextY = 18;
    }
    doc.setFontSize(11);
    doc.text('Timeline Breakdown', 14, nextY);
    autoTable(doc, {
        startY: nextY + 3,
        head: [['Bucket', 'Paid Orders', 'Revenue', 'New Customers', 'New Branches']],
        body: report.timeline.map((t) => [
            t.label,
            String(t.orders),
            formatInrAscii(t.revenue),
            String(t.newCustomers),
            String(t.newBranches),
        ]),
        headStyles: { fillColor: [51, 65, 85], fontSize: 8 },
        styles: { fontSize: 7.5, cellPadding: 1.8 },
    });

    if (report.orders.length > 0) {
        nextY = (doc.lastAutoTable?.finalY ?? nextY + 30) + 8;
        if (nextY > 250) {
            doc.addPage();
            nextY = 18;
        }
        doc.setFontSize(11);
        doc.text(`Order Ledger (${report.orders.length} records)`, 14, nextY);
        autoTable(doc, {
            startY: nextY + 3,
            head: [['Order', 'Date', 'Customer', 'Branch', 'Method', 'Status', 'Amount']],
            body: report.orders.map((o) => [
                `#${o.orderId.slice(-8).toUpperCase()}`,
                o.createdAt ? formatDateWithTime(o.createdAt) : '-',
                o.customerName,
                o.branchName,
                o.paymentMethod.toUpperCase(),
                o.status,
                formatInrAscii(o.totalAmount),
            ]),
            headStyles: { fillColor: [15, 23, 42], fontSize: 7.5 },
            styles: { fontSize: 7, cellPadding: 1.5 },
        });
    }

    doc.save(`${customBaseName || buildReportFileBase(report)}.pdf`);
};
