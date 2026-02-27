🚀 Rotina Pro Ultimate – PWA Gamificado com IA
O Rotina Pro é uma aplicação web progressiva (PWA) de alto desempenho projetada para transformar a produtividade diária em uma experiência de jogo. Desenvolvido com foco em segurança, uso offline e inteligência artificial, o sistema permite que o usuário gerencie suas tarefas de forma resiliente e estratégica.

🛠️ Tecnologias de Ponta
Frontend: HTML5, CSS3 e JavaScript Vanilla para máxima performance.

BaaS (Backend as a Service): Firebase (Authentication e Firestore).

Inteligência Artificial: Integração via API com o modelo Llama 3.3 (Groq) para geração de desafios e conteúdo dinâmico.

Arquitetura PWA: Implementação de Service Workers para suporte Offline-First, garantindo que o app funcione sem internet.

🔒 Arquitetura de Segurança (Security by Design)
Diferente de projetos básicos, o Rotina Pro implementa camadas de segurança avançadas:

Configuração Remota de Segredos: As chaves de API sensíveis (IA) não estão expostas no código-fonte. Elas são gerenciadas dinamicamente através de um Painel Master autenticado que se comunica com uma coleção protegida no Firestore.

Firestore Security Rules: Regras granulares garantem que cada usuário acesse exclusivamente seus próprios dados (isolamento de tenant).

Níveis de Acesso (RBAC): Sistema de permissões diferenciadas para usuários comuns e administradores (UID 7nIg2dUV...).

🏆 Funcionalidades Principais
Gamificação: Sistema de níveis (XP), combos de tarefas e conquista de medalhas (Ouro, Prata, Bronze).

Deep Work Mode: Temporizador de foco ininterrupto de 25 minutos com proteção contra distrações (mudança de aba).

Mural de Troféus: Conquistas automáticas como "Coruja" (madrugada) e "Máquina" (combo x5).

Leitura Bíblica Integrada: Missão diária com quiz gerado por IA para validação de leitura.

Painel Administrativo: Interface para monitoramento de presença em tempo real, envio de presentes de XP e gestão global do sistema.

🚀 Como Executar o Projeto
Clone o repositório.

Configure seu projeto no Firebase.

Aplique as Security Rules fornecidas no console do Firestore.

Suba os arquivos para o Firebase Hosting ou GitHub Pages.