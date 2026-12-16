import autoTable from 'jspdf-autotable';
import 'jspdf';
import { IRestaurantOrder } from '../types';
import { generatePdf } from './pdf';
import { formatInrCurrency } from '../components/chip/OrderChip';

declare module 'jspdf' {
    interface jsPDF {
        previousAutoTable?: {
            finalY: number;
        };
    }
}

export const downloadOrderInvoicePdf = (order: IRestaurantOrder): void => {
    const headers = ['Item', 'Quantity', 'Price', 'Total'];
    const rows = order.orderedItems?.map((item) => [
        item.name,
        item.quantity.toString(),
        item.price,
        item.price * item.quantity,
    ]);

    const fullAddress = [order.address?.address, order.address?.city, order.address?.country]
        .filter(Boolean)
        .join(', ');

    const customerInfo = {
        Name: order.userDetails?.name,
        Email: order.userDetails?.email,
        Phone: order.userDetails?.phone,
        Address: fullAddress,
    };

    const restaurantInfo = {
        Name: order.restaurantDetails?.name,
        Email: order.restaurantDetails?.email,
        Phone: order.restaurantDetails?.phone,
    };

    generatePdf({
        title: 'Order Invoice',
        generatePdfCallback: (doc) => {
            doc.setFontSize(12);
            doc.text('Customer Information', 10, 30);
            doc.setFontSize(10);
            let startY = 35;
            Object.entries(customerInfo).forEach(([key, value]) => {
                doc.text(`${key}: ${value || 'N/A'}`, 10, startY);
                startY += 5;
            });

            startY += 5;
            doc.setFontSize(12);
            doc.text('Restaurant Information', 10, startY);
            doc.setFontSize(10);
            startY += 5;
            Object.entries(restaurantInfo).forEach(([key, value]) => {
                doc.text(`${key}: ${value || 'N/A'}`, 10, startY);
                startY += 5;
            });

            startY += 10;
            autoTable(doc, {
                theme: 'plain',
                startY,
                head: [headers],
                body: rows || [],
            });

            const finalY = doc.previousAutoTable?.finalY || startY + 10;
            doc.setFontSize(12);
            doc.text(`Total Amount paid: ${formatInrCurrency(order.totalAmount)}`, 10, finalY + 10);

            doc.save(`order_invoice_${order._id.slice(-8)}.pdf`);
        },
    });
};
