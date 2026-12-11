import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { contactDescription } from './resources/contact';

export class Ciarem implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Ciarem',
		name: 'ciarem',
		icon: { light: 'file:ciarem.png', dark: 'file:ciarem.png' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Work with contacts and conversations in Ciarem',
		defaults: {
			name: 'Ciarem',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'ciaremApi', required: true }],
		requestDefaults: {
			baseURL: 'https://api.ciarem.ai/v1',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Contact',
						value: 'contact',
					},
				],
				default: 'contact',
			},
			...contactDescription,
		],
	};
}
