import { useEffect, useState } from 'react';
import styled, { useTheme } from 'styled-components';

import Privacy from '../content/privacy.md';
import Tos from '../content/tos.md';
import { UPSTREAM } from '../util/brand';
import { brand } from '../util/constants';
import Button from './Button.tsx';

const currentYear = new Date().getFullYear();

interface AboutProps {
  setVisible: (show: boolean) => void;
}

const notices = { tos: Tos, privacy: Privacy };
type NoticeKey = keyof typeof notices;

export default function About({ setVisible }: AboutProps) {
  const official = window.location.hostname === 'pastes.dev';
  const [notice, setNotice] = useState<NoticeKey | null>(null);
  const theme = useTheme();
  const logo =
    theme.lightOrDark === 'light' && brand.logoLight
      ? brand.logoLight
      : brand.logo;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (notice) {
        setNotice(null);
      } else {
        setVisible(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notice, setVisible]);

  if (notice) {
    const Notice = notices[notice];
    return (
      <NoticePanel>
        <CloseButton callback={() => setNotice(null)} />
        <Notice />
      </NoticePanel>
    );
  }

  return (
    <AboutPanel>
      <CloseButton callback={() => setVisible(false)} />
      <BannerContainer>
        {logo ? (
          <BannerImage src={logo} alt={brand.name} />
        ) : (
          <Banner>{brand.banner}</Banner>
        )}
      </BannerContainer>
      {brand.intro ? (
        <p>{brand.intro}</p>
      ) : (
        <p>
          <b>
            {brand.name} is {brand.tagline}
          </b>
          . It's a different take on conventional pastebin sites like
          pastebin.com or hastebin.
        </p>
      )}
      {official && (
        <>
          <p>
            <b>pastes.dev</b> is the official, publicly accessible paste
            instance, and can be used by anyone, subject to the{' '}
            <NoticeLink to="tos" show={setNotice}>
              Terms of Service
            </NoticeLink>{' '}
            and{' '}
            <NoticeLink to="privacy" show={setNotice}>
              Privacy Policy
            </NoticeLink>
            .
          </p>
          <p>
            To access pastes.dev programmatically, please use the{' '}
            <a
              href="https://github.com/lucko/paste/blob/master/API.md"
              target="_blank"
            >
              API
            </a>
            . :)
          </p>
          <p>
            Please{' '}
            <b>
              <a href="mailto:report-abuse@pastes.dev" target="_blank">
                report
              </a>
            </b>{' '}
            illegal, malicious, or abusive content so it can be removed.
          </p>
        </>
      )}
      {!official && <InstanceNotices />}
      {!official && (
        <p>
          {brand.name === UPSTREAM.name ? 'This instance' : brand.name} is based
          on{' '}
          <a href={UPSTREAM.repo} target="_blank" rel="noopener noreferrer">
            {UPSTREAM.name}
          </a>
          , the open-source app behind{' '}
          <a href={UPSTREAM.site} target="_blank" rel="noopener noreferrer">
            pastes.dev
          </a>
          , and is run independently of it.
          {brand.sourceUrl && (
            <>
              {' '}
              The source code for this instance is{' '}
              <a
                href={brand.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                available here
              </a>
              .
            </>
          )}
        </p>
      )}
      <Footer>
        {brand.owner && (
          <>
            {brand.owner !== brand.name && `${brand.name} `}&copy; {currentYear}{' '}
            {brand.owner}.
            <br />
          </>
        )}
        <a href="https://github.com/lucko/paste" target="_blank">
          paste
        </a>{' '}
        is free & open source on GitHub.
        <br />
        Copyright &copy; 2021-{currentYear}{' '}
        <a href="https://github.com/lucko" target="_blank">
          lucko
        </a>{' '}
        & other paste{' '}
        <a
          href="https://github.com/lucko/paste/graphs/contributors"
          target="_blank"
        >
          contributors
        </a>
        .
      </Footer>
    </AboutPanel>
  );
}

function InstanceNotices() {
  const { name, termsUrl, privacyUrl, abuseEmail } = brand;
  const link = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );

  return (
    <>
      {(termsUrl || privacyUrl) && (
        <p>
          Use of {name} is subject to the{' '}
          {termsUrl && link(termsUrl, 'Terms of Service')}
          {termsUrl && privacyUrl && ' and '}
          {privacyUrl && link(privacyUrl, 'Privacy Policy')}.
        </p>
      )}
      {abuseEmail && (
        <p>
          Please <b>{link(`mailto:${abuseEmail}`, 'report')}</b> illegal,
          malicious, or abusive content so it can be removed.
        </p>
      )}
    </>
  );
}

const NoticeLink = ({
  to,
  show,
  children,
}: {
  to: NoticeKey;
  show: (notice: NoticeKey) => void;
  children: string;
}) => (
  <a
    href="#"
    onClick={e => {
      show(to);
      e.preventDefault();
    }}
  >
    {children}
  </a>
);

const CloseButton = ({ callback }: { callback: () => void }) => (
  <CloseButtonContainer>
    <CloseButtonInner onClick={callback}>[X]</CloseButtonInner>
  </CloseButtonContainer>
);

const CloseButtonContainer = styled.div`
  position: absolute;
  top: 5px;
  right: 5px;
`;

const CloseButtonInner = styled(Button)`
  padding: 5px;
`;

const AboutPanel = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 99;
  padding: 10px;
  max-width: 650px;
  max-height: 100vh;
  overflow-y: auto;

  color: ${props => props.theme.primary};
  background-color: ${props => props.theme.secondary};

  span {
    color: ${props => props.theme.logo};
  }

  a {
    color: ${props => props.theme.logo};
  }
`;

const NoticePanel = styled(AboutPanel)`
  width: 900px;
  max-width: 100vw;
  max-height: 90vh;
`;

const BannerContainer = styled.div`
  display: flex;
  justify-content: center;
`;

const Banner = styled.div`
  background-color: ${props => props.theme.background};
  color: ${props => props.theme.logo};
  border-radius: 20px;
  font-size: 70px;
  letter-spacing: -5px;
  padding: 10px;
  font-weight: bold;
`;

const BannerImage = styled.img`
  display: block;
  box-sizing: border-box;
  max-width: 100%;
  height: 104px;
  padding: 24px 28px;
  border-radius: 20px;
  background-color: ${props => props.theme.background};
`;

const Footer = styled.p`
  text-align: center;
`;
