import type {
	IDataObject,
	IExecuteSingleFunctions,
	ILoadOptionsFunctions,
	INodeListSearchResult,
	INodePropertyOptions,
} from 'n8n-workflow';

export const BASE_URL = 'https://api.ciarem.ai/v1';

type ListBody = { items: IDataObject[]; next_cursor: string | null };

// Lists are read both while filling in the node and while it runs.
type Caller = ILoadOptionsFunctions | IExecuteSingleFunctions;

async function list(this: Caller, url: string, qs: IDataObject = {}): Promise<ListBody> {
	return (await this.helpers.httpRequestWithAuthentication.call(this, 'ciaremApi', {
		baseURL: BASE_URL,
		url,
		qs,
		arrayFormat: 'repeat',
		json: true,
	})) as ListBody;
}

/** Every page of a short, organization-configured list (members, stages, properties). */
export async function listAll(
	this: Caller,
	url: string,
	qs: IDataObject = {},
): Promise<IDataObject[]> {
	const items: IDataObject[] = [];
	let cursor: string | undefined;
	do {
		const body = await list.call(this, url, { ...qs, limit: 100, ...(cursor ? { cursor } : {}) });
		items.push(...body.items);
		cursor = body.next_cursor ?? undefined;
	} while (cursor);
	return items;
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

function contactName(contact: IDataObject): string {
	const name = [text(contact.first_name), text(contact.last_name)].filter(Boolean).join(' ');
	const handle = text(contact.email) || text(contact.phone);
	return [name, handle].filter(Boolean).join(' · ') || text(contact.id);
}

async function templates(
	this: ILoadOptionsFunctions,
	qs: IDataObject,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const body = await list.call(this, '/templates', {
		...qs,
		limit: 50,
		...(filter ? { q: filter } : {}),
		...(paginationToken ? { cursor: paginationToken } : {}),
	});
	return {
		results: body.items.map((template) => ({
			name: `${text(template.name)} (${text(template.language)})`,
			value: text(template.id),
		})),
		paginationToken: body.next_cursor ?? undefined,
	};
}

export const listSearch = {
	async searchContacts(
		this: ILoadOptionsFunctions,
		filter?: string,
		paginationToken?: string,
	): Promise<INodeListSearchResult> {
		const body = await list.call(this, '/contacts', {
			limit: 50,
			...(filter ? { q: filter } : {}),
			...(paginationToken ? { cursor: paginationToken } : {}),
		});
		return {
			results: body.items.map((contact) => ({
				name: contactName(contact),
				value: text(contact.id),
			})),
			paginationToken: body.next_cursor ?? undefined,
		};
	},

	// The API has no conversation search, so this lists the most recent ones.
	async listConversations(
		this: ILoadOptionsFunctions,
		_filter?: string,
		paginationToken?: string,
	): Promise<INodeListSearchResult> {
		const body = await list.call(this, '/conversations', {
			limit: 50,
			...(paginationToken ? { cursor: paginationToken } : {}),
		});
		return {
			results: body.items.map((conversation) => ({
				name: `${text(conversation.display_name)} · ${text(conversation.channel_kind)} · ${text(conversation.status)}`,
				value: text(conversation.id),
			})),
			paginationToken: body.next_cursor ?? undefined,
		};
	},

	async searchTemplates(
		this: ILoadOptionsFunctions,
		filter?: string,
		paginationToken?: string,
	): Promise<INodeListSearchResult> {
		return await templates.call(this, {}, filter, paginationToken);
	},

	// Only an approved template can be sent.
	async searchApprovedTemplates(
		this: ILoadOptionsFunctions,
		filter?: string,
		paginationToken?: string,
	): Promise<INodeListSearchResult> {
		return await templates.call(this, { status: 'APPROVED' }, filter, paginationToken);
	},
};

async function members(this: ILoadOptionsFunctions): Promise<IDataObject[]> {
	return (await listAll.call(this, '/members')).filter((member) => member.active);
}

const memberName = (member: IDataObject): string =>
	text(member.name) || text(member.email) || text(member.id);

// File properties take an upload, which the node does not send.
const FILE_KINDS = ['FILE', 'MULTI_FILE'];

export const loadOptions = {
	async getContactProperties(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return (await listAll.call(this, '/properties'))
			.filter((property) => !property.archived_at && !FILE_KINDS.includes(text(property.kind)))
			.map((property) => ({
				name: text(property.label),
				value: text(property.key),
				description: text(property.description) || undefined,
			}));
	},

	async getMembers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return (await members.call(this)).map((member) => ({
			name: memberName(member),
			value: text(member.id),
		}));
	},

	// A conversation is assigned by the member's sign-in email.
	async getMemberEmails(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return (await members.call(this))
			.filter((member) => member.email && member.role !== 'viewer')
			.map((member) => ({ name: memberName(member), value: text(member.email) }));
	},

	async getTeams(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return (await listAll.call(this, '/teams')).map((team) => ({
			name: text(team.name),
			value: text(team.id),
			description: text(team.description) || undefined,
		}));
	},

	async getConversationTags(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return (await listAll.call(this, '/conversation-tags')).map((tag) => ({
			name: text(tag.name),
			value: text(tag.id),
			description: text(tag.description) || undefined,
		}));
	},

	// Only a published Flow can be sent.
	async getPublishedFlows(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return (await listAll.call(this, '/flows', { status: 'PUBLISHED' })).map((flow) => ({
			name: text(flow.name),
			value: text(flow.id),
		}));
	},

	async getFunnelStages(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return (await listAll.call(this, '/funnel-stages')).map((stage) => ({
			name: text(stage.name),
			value: text(stage.id),
		}));
	},

	async getWhatsAppNumbers(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		return (await listAll.call(this, '/channels/whatsapp/phones')).map((phone) => ({
			name: [text(phone.display_name), text(phone.phone_number)].filter(Boolean).join(' · '),
			value: text(phone.id),
		}));
	},

	// The variables the chosen template needs, by the name the template uses.
	async getTemplateVariables(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const templateId = this.getCurrentNodeParameter('templateId', { extractValue: true });
		if (typeof templateId !== 'string' || !templateId) return [];
		const requirements = (await this.helpers.httpRequestWithAuthentication.call(this, 'ciaremApi', {
			baseURL: BASE_URL,
			url: `/templates/${encodeURIComponent(templateId)}/send-requirements`,
			json: true,
		})) as { variables?: string[] };
		return (requirements.variables ?? []).map((name) => ({ name, value: name }));
	},
};
