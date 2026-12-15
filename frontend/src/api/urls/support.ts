const SUPPORT_URL = '/support';

const supportApiUrls = {
    contactUrl: `${SUPPORT_URL}/contact`,
    ticketsUrl: `${SUPPORT_URL}/tickets`,
    myTicketsUrl: `${SUPPORT_URL}/tickets/my`,
    adminSupportUrl: `${SUPPORT_URL}/admin`,
    adminUpdateSupportUrl: (id: string) => `${SUPPORT_URL}/admin/${id}`,
};

export default supportApiUrls;
