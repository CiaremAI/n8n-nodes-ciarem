import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { contactDescription } from './resources/contact';
import { conversationDescription } from './resources/conversation';
import { messageDescription } from './resources/message';
import { templateDescription } from './resources/template';
import { BASE_URL, listSearch, loadOptions } from './shared/methods';

export class Ciarem implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Ciarem',
		name: 'ciarem',
		icon: { light: 'file:ciarem.png', dark: 'file:ciarem.png' },
		group: ['transform'],
		version: 1,
		subtitle:
			'={{ ({ getAll: "get many" }[$parameter["operation"]] ?? $parameter["operation"]) + ": " + $parameter["resource"] }}',
		description: 'Work with contacts, conversations and WhatsApp templates in Ciarem',
		defaults: {
			name: 'Ciarem',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'ciaremApi', required: true }],
		requestDefaults: {
			baseURL: BASE_URL,
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
			// The API reads a list filter as a repeated key: status=open&status=resolved.
			arrayFormat: 'repeat',
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Contact', value: 'contact' },
					{ name: 'Conversation', value: 'conversation' },
					{ name: 'Message', value: 'message' },
					{ name: 'WhatsApp Template', value: 'template' },
				],
				default: 'contact',
			},
			...contactDescription,
			...conversationDescription,
			...messageDescription,
			...templateDescription,
		],
	};

	methods = { listSearch, loadOptions };
}
