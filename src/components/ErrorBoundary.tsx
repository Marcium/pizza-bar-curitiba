import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary capturou erro não tratado:", error, errorInfo);
  }

  private handleResetCache = () => {
    try {
      localStorage.removeItem("pizza_orders");
      localStorage.removeItem("pizza_saved_cart");
      localStorage.removeItem("pizza_past_orders_client");
      localStorage.removeItem("pizza_past_order_ids");
      localStorage.removeItem("pizza_contingency_local_only");
      localStorage.removeItem("pizza_menu_view_mode");
    } catch (e) {
      console.warn("Erro ao limpar caches residuais:", e);
    }
    window.location.href = window.location.origin + window.location.pathname;
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5 animate-fade-in">
            <div className="w-16 h-16 rounded-2xl bg-red-600/10 border border-red-500/20 text-red-500 flex items-center justify-center mx-auto text-3xl">
              🍕
            </div>

            <div className="space-y-2">
              <h1 className="text-lg font-black uppercase tracking-wider text-white">
                Pizza Bar Curitiba
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed font-medium">
                Detectamos uma oscilação temporária no cache do navegador ao sincronizar os dados. Clique abaixo para restabelecer a conexão limpa com o sistema.
              </p>
            </div>

            {this.state.error && (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-left">
                <p className="text-[10px] font-mono text-red-400 break-all leading-normal">
                  {this.state.error.message || String(this.state.error)}
                </p>
              </div>
            )}

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={this.handleResetCache}
                className="w-full bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-xs py-3.5 px-4 rounded-xl uppercase tracking-wider transition cursor-pointer shadow-lg shadow-red-600/20 flex items-center justify-center gap-2"
              >
                <span>🔄</span>
                <span>Restaurar & Sincronizar Limpo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                }}
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs py-2.5 px-4 rounded-xl transition cursor-pointer"
              >
                Tentar Recarregar Interface
              </button>
            </div>

            <p className="text-[10px] text-slate-500 font-mono">
              Os dados salvos no banco de dados na Nuvem continuam 100% seguros.
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
