import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class CiaremApi implements ICredentialType {
	name = 'ciaremApi';

	displayName = 'Ciarem API';

	icon = { light: 'file:../nodes/Ciarem/ciarem.png', dark: 'file:../nodes/Ciarem/ciarem.png' } as const;

	documentationUrl = 'https://github.com/CiaremAI/n8n-nodes-ciarem?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description: 'Create one in Ciarem under Settings > API keys. It starts with "oak_".',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.ciarem.ai/v1',
			url: '/me',
		},
	};
}
