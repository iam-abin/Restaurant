import 'reflect-metadata';
import * as queues from '../../src/queues';
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from '../../src/constants';
import { BadRequestError, NotFoundError } from '../../src/errors';
import { SupportService } from '../../src/services/support.service';
import { UserRole } from '../../src/types';

jest.mock('../../src/queues', () => {
    const actual = jest.requireActual('../../src/queues');
    return {
        ...actual,
        enqueueSupportEmail: jest.fn().mockResolvedValue(true),
    };
});

describe('SupportService (Contact Us, Tickets & Emails)', () => {
    const createMocks = () => {
        const supportRequestRepository = {
            create: jest.fn(),
            findById: jest.fn(),
            findCustomerTicketsPaginated: jest.fn(),
            findAdminPaginated: jest.fn(),
            updateStatusById: jest.fn(),
        };
        const userRepository = {
            findUserById: jest.fn(),
        };
        const service = new SupportService(supportRequestRepository as never, userRepository as never);
        return { service, supportRequestRepository, userRepository };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('configures RBAC permissions for Super Admin support review & Customer ticket submission', () => {
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.SUPER_ADMIN]).toContain(PERMISSIONS.SUPPORT_READ);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.SUPER_ADMIN]).toContain(PERMISSIONS.SUPPORT_UPDATE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).not.toContain(PERMISSIONS.SUPPORT_READ);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).not.toContain(PERMISSIONS.SUPPORT_UPDATE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.USER]).toContain(PERMISSIONS.SUPPORT_TICKET_CREATE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.USER]).toContain(PERMISSIONS.SUPPORT_TICKET_READ_OWN);
    });

    test('submitContactUs creates normalized contact entry and enqueues acknowledgement email', async () => {
        const { service, supportRequestRepository } = createMocks();
        supportRequestRepository.create.mockImplementation(async (data) => data);

        const created = await service.submitContactUs({
            name: '  Guest Client  ',
            email: '  GUEST@Example.com ',
            phone: '9876543210',
            subject: '  Partnership inquiry ',
            message: '  We would like to partner with Restro. ',
        });

        expect(created.type).toBe('contact');
        expect(created.ticketNumber).toMatch(/^CNT-[0-9A-F]{6}$/);
        expect(created.name).toBe('Guest Client');
        expect(created.email).toBe('guest@example.com');
        expect(queues.enqueueSupportEmail).toHaveBeenCalledWith({
            kind: 'acknowledgement',
            toEmail: 'guest@example.com',
            name: 'Guest Client',
            referenceNumber: created.ticketNumber,
            type: 'contact',
            subject: 'Partnership inquiry',
        });
    });

    test('submitContactUs blocks temporary/disposable email domains via fakeout', async () => {
        const { service, supportRequestRepository } = createMocks();

        await expect(
            service.submitContactUs({
                name: 'Temp Visitor',
                email: 'burner@mailinator.com',
                subject: 'Question',
                message: 'Testing disposable email rejection.',
            }),
        ).rejects.toThrow(BadRequestError);

        expect(supportRequestRepository.create).not.toHaveBeenCalled();
        expect(queues.enqueueSupportEmail).not.toHaveBeenCalled();
    });

    test('raiseCustomerTicket creates TKT ticket using logged-in user email and enqueues confirmation email', async () => {
        const { service, supportRequestRepository, userRepository } = createMocks();
        userRepository.findUserById.mockResolvedValue({
            _id: 'cust-1',
            name: 'Abin',
            email: 'abin@example.com',
            phone: 9876543210,
        });
        supportRequestRepository.create.mockImplementation(async (data) => data);

        const ticket = await service.raiseCustomerTicket('cust-1', {
            category: 'order_issue',
            priority: 'high',
            orderReference: 'ORD-101',
            subject: 'Missing item in order',
            message: 'One burger was missing from my delivered order.',
        });

        expect(ticket.type).toBe('ticket');
        expect(ticket.ticketNumber).toMatch(/^TKT-[0-9A-F]{6}$/);
        expect(ticket.userId).toBe('cust-1');
        expect(ticket.email).toBe('abin@example.com');
        expect(queues.enqueueSupportEmail).toHaveBeenCalledWith({
            kind: 'acknowledgement',
            toEmail: 'abin@example.com',
            name: 'Abin',
            referenceNumber: ticket.ticketNumber,
            type: 'ticket',
            subject: 'Missing item in order',
        });
    });

    test('raiseCustomerTicket throws NotFoundError when customer does not exist', async () => {
        const { service, userRepository } = createMocks();
        userRepository.findUserById.mockResolvedValue(null);

        await expect(
            service.raiseCustomerTicket('missing-user', {
                category: 'other',
                priority: 'low',
                subject: 'Test ticket',
                message: 'Valid length message body',
            }),
        ).rejects.toThrow(NotFoundError);
    });

    test('listAdminSupportRequests computes pagination and forwards filters', async () => {
        const { service, supportRequestRepository } = createMocks();
        supportRequestRepository.findAdminPaginated.mockResolvedValue({
            items: [{ _id: 's1', type: 'contact', ticketNumber: 'CNT-AABBCC' }],
            totalCount: 25,
            summary: { total: 25, open: 10, inProgress: 5, resolved: 10, contacts: 12, tickets: 13 },
        });

        const res = await service.listAdminSupportRequests({
            page: 2,
            limit: 10,
            type: 'contact',
            status: 'open',
            search: 'guest',
        });

        expect(supportRequestRepository.findAdminPaginated).toHaveBeenCalledWith({
            type: 'contact',
            status: 'open',
            search: 'guest',
            skip: 10,
            limit: 10,
        });
        expect(res.numberOfPages).toBe(3);
        expect(res.summary.contacts).toBe(12);
    });

    test('updateSupportRequestStatus enqueues reply email only for pre-login contact enquiries and stores reply on tickets', async () => {
        const { service, supportRequestRepository } = createMocks();

        // 1. Pre-login contact enquiry with reply -> enqueues reply email
        supportRequestRepository.findById.mockResolvedValueOnce({
            _id: 'sup-contact',
            type: 'contact',
            status: 'open',
        });
        supportRequestRepository.updateStatusById.mockResolvedValueOnce({
            _id: 'sup-contact',
            type: 'contact',
            ticketNumber: 'CNT-112233',
            name: 'Guest Client',
            email: 'guest@example.com',
            subject: 'Catering quote',
            status: 'resolved',
            adminNote: 'We sent you our catering brochure.',
        });

        await service.updateSupportRequestStatus('sup-contact', 'super-1', {
            status: 'resolved',
            adminNote: 'We sent you our catering brochure.',
        });

        expect(queues.enqueueSupportEmail).toHaveBeenCalledWith({
            kind: 'reply',
            toEmail: 'guest@example.com',
            name: 'Guest Client',
            referenceNumber: 'CNT-112233',
            originalSubject: 'Catering quote',
            status: 'resolved',
            replyMessage: 'We sent you our catering brochure.',
        });

        jest.clearAllMocks();

        // 2. Logged-in customer ticket -> stored in adminNote for View Details without emailing reply
        supportRequestRepository.findById.mockResolvedValueOnce({
            _id: 'sup-ticket',
            type: 'ticket',
            status: 'open',
        });
        supportRequestRepository.updateStatusById.mockResolvedValueOnce({
            _id: 'sup-ticket',
            type: 'ticket',
            ticketNumber: 'TKT-445566',
            name: 'Abin',
            email: 'abin@example.com',
            subject: 'Missing fries',
            status: 'resolved',
            adminNote: 'Refund issued to your payment method.',
        });

        const updatedTicket = await service.updateSupportRequestStatus('sup-ticket', 'super-1', {
            status: 'resolved',
            adminNote: 'Refund issued to your payment method.',
        });

        expect(updatedTicket.adminNote).toBe('Refund issued to your payment method.');
        expect(queues.enqueueSupportEmail).not.toHaveBeenCalled();
    });
});
