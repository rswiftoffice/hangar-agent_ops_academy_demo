// Kubernetes manifest generator. Secrets are only ever read with secretKeyRef from a
// Secret the team creates itself; no value is written into the file.
import {
  AGENT_LIMITS,
  AGENT_PORT,
  IMAGES,
  OTEL_COLLECTOR_CONFIG,
  RUN_AS_ID,
  agentSettings,
} from '@/lib/generatorsCommon';
import type { SandboxConfig } from '@/lib/sandboxConfig';

const SECRET_NAME = 'agent-secrets';

function containerSecurity(indent: string): string[] {
  return [
    `${indent}securityContext:`,
    `${indent}  readOnlyRootFilesystem: true`,
    `${indent}  allowPrivilegeEscalation: false`,
    `${indent}  capabilities:`,
    `${indent}    drop: ["ALL"]`,
  ];
}

function podSecurity(indent: string): string[] {
  return [
    `${indent}securityContext:`,
    `${indent}  runAsNonRoot: true`,
    `${indent}  runAsUser: ${RUN_AS_ID}`,
    `${indent}  runAsGroup: ${RUN_AS_ID}`,
    `${indent}  seccompProfile:`,
    `${indent}    type: RuntimeDefault`,
  ];
}

function secretEnv(name: string, key: string): string[] {
  return [
    `            - name: ${name}`,
    '              valueFrom:',
    '                secretKeyRef:',
    `                  name: ${SECRET_NAME}`,
    `                  key: ${key}`,
  ];
}

function service(name: string, port: number): string[] {
  return [
    '---',
    'apiVersion: v1',
    'kind: Service',
    'metadata:',
    `  name: ${name}`,
    'spec:',
    '  selector:',
    `    app: ${name}`,
    '  ports:',
    `    - port: ${port}`,
    `      targetPort: ${port}`,
  ];
}

function agentDeployment(config: SandboxConfig, pgvector: boolean): string[] {
  const limits = AGENT_LIMITS[config.archetype];
  return [
    '---',
    'apiVersion: apps/v1',
    'kind: Deployment',
    'metadata:',
    '  name: agent-runtime',
    'spec:',
    '  replicas: 2',
    '  selector:',
    '    matchLabels:',
    '      app: agent-runtime',
    '  template:',
    '    metadata:',
    '      labels:',
    '        app: agent-runtime',
    '    spec:',
    '      automountServiceAccountToken: false',
    ...podSecurity('      '),
    '      containers:',
    '        - name: agent-runtime',
    `          image: ${IMAGES.agent}`,
    '          ports:',
    `            - containerPort: ${AGENT_PORT}`,
    ...containerSecurity('          '),
    '          env:',
    ...agentSettings(config).flatMap(([name, value]) => [`            - name: ${name}`, `              value: "${value}"`]),
    ...secretEnv('MODEL_API_KEY', 'model-api-key'),
    ...(pgvector
      ? [
          ...secretEnv('DATABASE_URL', 'database-url'),
          '            - name: REDIS_URL',
          '              value: "redis://redis:6379"',
        ]
      : []),
    '          resources:',
    '            requests:',
    `              cpu: "${Number(limits.cpu) / 2}"`,
    `              memory: ${limits.memory}`,
    '            limits:',
    `              cpu: "${limits.cpu}"`,
    `              memory: ${limits.memory}`,
    '          readinessProbe:',
    '            httpGet:',
    '              path: /health',
    `              port: ${AGENT_PORT}`,
    '          livenessProbe:',
    '            httpGet:',
    '              path: /health',
    `              port: ${AGENT_PORT}`,
    '            initialDelaySeconds: 10',
    '          volumeMounts:',
    '            - name: tmp',
    '              mountPath: /tmp',
    '      volumes:',
    '        - name: tmp',
    '          emptyDir: {}',
  ];
}

function sandboxParts(): string[] {
  return [
    '---',
    '# Runs model-written code: no secrets, no service account, and the policy below blocks all traffic out.',
    'apiVersion: apps/v1',
    'kind: Deployment',
    'metadata:',
    '  name: tool-sandbox',
    'spec:',
    '  replicas: 2',
    '  selector:',
    '    matchLabels:',
    '      app: tool-sandbox',
    '  template:',
    '    metadata:',
    '      labels:',
    '        app: tool-sandbox',
    '    spec:',
    '      automountServiceAccountToken: false',
    ...podSecurity('      '),
    '      containers:',
    '        - name: tool-sandbox',
    `          image: ${IMAGES.sandbox}`,
    '          ports:',
    '            - containerPort: 9000',
    ...containerSecurity('          '),
    '          resources:',
    '            limits:',
    '              cpu: "0.5"',
    '              memory: 256Mi',
    '          volumeMounts:',
    '            - name: tmp',
    '              mountPath: /tmp',
    '      volumes:',
    '        - name: tmp',
    '          emptyDir:',
    '            sizeLimit: 64Mi',
    ...service('tool-sandbox', 9000),
    '---',
    'apiVersion: networking.k8s.io/v1',
    'kind: NetworkPolicy',
    'metadata:',
    '  name: tool-sandbox-no-egress',
    'spec:',
    '  podSelector:',
    '    matchLabels:',
    '      app: tool-sandbox',
    '  policyTypes: ["Ingress", "Egress"]',
    '  ingress:',
    '    - from:',
    '        - podSelector:',
    '            matchLabels:',
    '              app: agent-runtime',
    '  egress: []',
  ];
}

function memoryParts(): string[] {
  return [
    '---',
    'apiVersion: apps/v1',
    'kind: StatefulSet',
    'metadata:',
    '  name: pgvector',
    'spec:',
    '  serviceName: pgvector',
    '  replicas: 1',
    '  selector:',
    '    matchLabels:',
    '      app: pgvector',
    '  template:',
    '    metadata:',
    '      labels:',
    '        app: pgvector',
    '    spec:',
    '      containers:',
    '        - name: pgvector',
    `          image: ${IMAGES.pgvector}`,
    '          ports:',
    '            - containerPort: 5432',
    '          env:',
    '            - name: POSTGRES_USER',
    '              value: agent',
    '            - name: POSTGRES_DB',
    '              value: agent',
    ...secretEnv('POSTGRES_PASSWORD', 'postgres-password'),
    '          volumeMounts:',
    '            - name: data',
    '              mountPath: /var/lib/postgresql/data',
    '  volumeClaimTemplates:',
    '    - metadata:',
    '        name: data',
    '      spec:',
    '        accessModes: ["ReadWriteOnce"]',
    '        resources:',
    '          requests:',
    '            storage: 5Gi',
    ...service('pgvector', 5432),
    '---',
    'apiVersion: apps/v1',
    'kind: Deployment',
    'metadata:',
    '  name: redis',
    'spec:',
    '  replicas: 1',
    '  selector:',
    '    matchLabels:',
    '      app: redis',
    '  template:',
    '    metadata:',
    '      labels:',
    '        app: redis',
    '    spec:',
    '      automountServiceAccountToken: false',
    '      containers:',
    '        - name: redis',
    `          image: ${IMAGES.redis}`,
    '          args: ["--save", "", "--appendonly", "no"]',
    '          ports:',
    '            - containerPort: 6379',
    ...containerSecurity('          '),
    '          resources:',
    '            limits:',
    '              memory: 256Mi',
    ...service('redis', 6379),
  ];
}

function telemetryParts(): string[] {
  return [
    '---',
    'apiVersion: v1',
    'kind: ConfigMap',
    'metadata:',
    '  name: otel-collector-config',
    'data:',
    '  config.yaml: |',
    ...OTEL_COLLECTOR_CONFIG.map((line) => `    ${line}`),
    '---',
    'apiVersion: apps/v1',
    'kind: Deployment',
    'metadata:',
    '  name: otel-collector',
    'spec:',
    '  replicas: 1',
    '  selector:',
    '    matchLabels:',
    '      app: otel-collector',
    '  template:',
    '    metadata:',
    '      labels:',
    '        app: otel-collector',
    '    spec:',
    '      automountServiceAccountToken: false',
    ...podSecurity('      '),
    '      containers:',
    '        - name: otel-collector',
    `          image: ${IMAGES.otel}`,
    '          args: ["--config=/etc/otelcol/config.yaml"]',
    '          ports:',
    '            - containerPort: 4318',
    ...containerSecurity('          '),
    '          resources:',
    '            limits:',
    '              memory: 256Mi',
    '          volumeMounts:',
    '            - name: config',
    '              mountPath: /etc/otelcol',
    '      volumes:',
    '        - name: config',
    '          configMap:',
    '            name: otel-collector-config',
    ...service('otel-collector', 4318),
  ];
}

export function generateKubernetes(config: SandboxConfig): string {
  const pgvector = config.storage === 'pgvector';
  const header = [
    '# deployment.yaml, generated by AgentOps Academy for a practice agent.',
    '# Check it against your own cluster and security rules before using it.',
    `# Create the secrets first, from a file that stays out of git:`,
    `#   kubectl create secret generic ${SECRET_NAME} --from-env-file=agent.secrets.env`,
    `# The file needs the keys: model-api-key${pgvector ? ', database-url, postgres-password' : ''}`,
  ];
  if (config.target === 'serverless') {
    header.push(
      '# Serverless target: a serverless container runs the same image, environment and limits.',
      '# Use this file with Knative, or copy those values into your provider\'s service settings.',
    );
  }
  const body = [
    ...agentDeployment(config, pgvector),
    ...service('agent-runtime', AGENT_PORT),
    ...(config.isolation === 'sandboxed' ? sandboxParts() : []),
    ...(pgvector ? memoryParts() : []),
    ...telemetryParts(),
  ];
  return `${[...header, ...body].join('\n')}\n`;
}
